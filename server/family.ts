// The families: making one, its name, who is in, on which phones, and how to take one out. Only the screen that shows it asks: it is nobody else's business.
import type { Family } from "../shared/types.ts"
import { closeDoors, COUNT } from "./auth.ts"
import { alive, everywhere } from "./families.ts"
import { account, adult, type Call, type Handler, read, Refused, signedIn, words } from "./http.ts"
import { isId } from "./sync.ts"

const idOf = async (c: Call) => String((await read(c)).id ?? "")

/** One more family. Whoever makes it is an adult in it, and brings along whom they want of the one they have open. Its `id` comes from the phone, so that one asked for again, since the network took the answer away, is not made twice. */
const create: Handler = async (c) => {
  const { id: me, session } = account(c), body = await read(c), name = words(body.name, "name"), { people = [], id = crypto.randomUUID() } = body, open = c.me?.home ?? "", { DB } = c.env
  if (!Array.isArray(people) || !people.every((p) => typeof p === "string") || !isId(id)) throw new Refused(400, "broken")
  const made = await DB.prepare("SELECT EXISTS (SELECT 1 FROM member WHERE home = ?1 AND id = ?2 AND removed = 0) AS mine FROM home WHERE id = ?1").bind(id, me).first<{ mine: number }>()
  if (made?.mine) return Response.json({ id })
  if (made) throw new Refused(400, "broken")
  const all = [me, ...(people as string[])], REV = "(SELECT rev FROM counter)"
  await DB.batch([
    DB.prepare(COUNT),
    // with two of them, the first needs a name too
    ...(body.first !== undefined && c.me?.role === "adult" ? [DB.prepare(`UPDATE home SET rev = ${REV}, name = ? WHERE id = ? AND name IS NULL`).bind(words(body.first, "first"), open)] : []),
    // what the server knows of itself stands in every family's row
    DB.prepare(`INSERT INTO home (id, rev, name, tz, copied, photos, newest, newest_at) SELECT ?, ${REV}, ?, tz, copied, photos, newest, newest_at FROM home ORDER BY id = ? DESC, rowid LIMIT 1`).bind(id, name, open),
    DB.prepare(`INSERT INTO member (home, id, rev, name, role, remind, remind_at, cold) SELECT ?1, id, ${REV}, name, CASE id WHEN ?2 THEN 'adult' ELSE role END, remind, remind_at, cold FROM member WHERE home = ?3 AND removed = 0 AND id IN (SELECT value FROM json_each(?4))`).bind(id, me, open, JSON.stringify(all)),
    // someone who has none open
    DB.prepare(`INSERT INTO member (home, id, rev, name, role) SELECT ?, id, ${REV}, name, 'adult' FROM person WHERE id = ? ON CONFLICT DO NOTHING`).bind(id, me),
    ...closeDoors(DB, id, all, session),
  ])
  return Response.json({ id })
}

const rename: Handler = async (c) => {
  const me = adult(c), name = words((await read(c)).name, "name"), { DB } = c.env
  await DB.batch([DB.prepare(COUNT), DB.prepare("UPDATE home SET rev = (SELECT rev FROM counter), name = ? WHERE id = ?").bind(name, me.home)])
  return Response.json({ ok: true })
}

const show: Handler = async (c) => {
  const me = signedIn(c), all = me.role === "adult" ? 1 : 0, { DB } = c.env
  const [invites, accounts, devices] = await DB.batch([
    DB.prepare('SELECT i.hash AS id, i.name, i.role, i.expires FROM invite i JOIN member m ON m.home = i.home AND m.id = i."by" AND m.removed = 0 WHERE i.home = ? AND i.used IS NULL AND ? ORDER BY i.created').bind(me.home, all),
    DB.prepare(`SELECT id FROM member WHERE home = ?1 AND removed = 0 AND (id = ?2 OR (?3 AND ${everywhere("member.id", "?2")}))`).bind(me.home, me.id, all),
    DB.prepare(`SELECT s.hash AS id, s.person AS member, s.device, s.seen FROM session s JOIN member m ON m.home = ?1 AND m.id = s.person AND m.removed = 0 WHERE s.expires > ?4 AND (s.person = ?2 OR (?3 AND ${everywhere("s.person", "?2")})) ORDER BY s.seen DESC, s.created DESC`).bind(me.home, me.id, all, Date.now()),
  ])
  return Response.json({
    invites: invites!.results as Family["invites"], accounts: (accounts!.results as { id: string }[]).map((a) => a.id),
    devices: (devices!.results as Family["devices"]).map((d) => ({ ...d, here: d.id === me.session })),
  } satisfies Family)
}

/** A lost phone: out at once, no more messages on it, and its fingerprint opens nothing. */
const signOut: Handler = async (c) => {
  const me = signedIn(c), id = await idOf(c), { DB } = c.env
  const s = await DB.prepare(`SELECT s.person FROM session s WHERE s.hash = ?1 AND (s.person = ?2 OR (?3 AND s.person IN (SELECT id FROM member WHERE home = ?4 AND removed = 0) AND ${everywhere("s.person", "?2")}))`)
    .bind(id, me.id, me.role === "adult" ? 1 : 0, me.home).first<{ person: string }>()
  if (!s) throw new Refused(404, "unknown")
  // where we do not know which device it was, or it left by itself, it goes too: the phones still in register again when they open, and a finger is asked for again
  await DB.batch([
    ...["push", "passkey"].map((t) => DB.prepare(`DELETE FROM ${t} WHERE session = ? OR (person = ? AND (session IS NULL OR session NOT IN (SELECT hash FROM session)))`).bind(id, s.person)),
    DB.prepare("DELETE FROM session WHERE hash = ?").bind(id),
  ])
  return Response.json({ ok: true })
}

/** Out of the family, and with the last one out of every device. Never oneself, and only while whoever asks is still in: so an adult always remains, also when two remove each other. */
const remove: Handler = async (c) => {
  const me = adult(c), id = await idOf(c), { DB } = c.env
  const [, gone] = await DB.batch([
    DB.prepare(COUNT),
    DB.prepare("UPDATE member SET removed = 1, rev = (SELECT rev FROM counter) WHERE home = ?3 AND id = ?1 AND id <> ?2 AND removed = 0 AND EXISTS (SELECT 1 FROM member WHERE home = ?3 AND id = ?2 AND removed = 0)").bind(id, me.id, me.home),
    DB.prepare("DELETE FROM told WHERE home = ?1 AND endpoint IN (SELECT p.endpoint FROM push p JOIN member m ON m.home = ?1 AND m.id = p.person AND m.removed = 1 WHERE p.person = ?2)").bind(me.home, id),
    ...["push", "passkey", "pin", "session"].map((t) => DB.prepare(`DELETE FROM ${t} WHERE person = ?1 AND NOT ${alive("?1")}`).bind(id)),
  ])
  if (!gone?.meta.changes) throw new Refused(404, "unknown")
  return Response.json({ ok: true })
}

export const familyRoutes: Record<string, Handler> = { "POST /api/family": create, "PUT /api/family": rename, "GET /api/family": show, "DELETE /api/device": signOut, "DELETE /api/member": remove }
