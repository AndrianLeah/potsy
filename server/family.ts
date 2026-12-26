// Who is in, on which phones, and how to take one out. Only the screen that shows it asks: it is nobody else's business.
import { type Call, type Handler, type Me, read, Refused, signedIn } from "./http.ts"

export interface Family {
  invites: { id: string; name: string; role: Me["role"]; expires: number }[]
  devices: { id: string; member: string; device: string; seen: number; /** The one that asks. */ here: boolean }[]
}

const adult = (c: Call): Me => { const me = signedIn(c); if (me.role !== "adult") throw new Refused(403, "adults-only"); return me }
const idOf = async (c: Call) => String((await read(c)).id ?? "")

const show: Handler = async (c) => {
  const me = signedIn(c), all = me.role === "adult" ? 1 : 0, { DB } = c.env
  const [invites, devices] = await DB.batch([
    DB.prepare('SELECT i.hash AS id, i.name, i.role, i.expires FROM invite i JOIN member m ON m.id = i."by" AND m.removed = 0 WHERE i.used IS NULL AND ? ORDER BY i.created').bind(all),
    DB.prepare("SELECT s.hash AS id, s.member, s.device, s.seen FROM session s JOIN member m ON m.id = s.member AND m.removed = 0 WHERE s.expires > ? AND (? OR s.member = ?) ORDER BY s.seen DESC, s.created DESC").bind(Date.now(), all, me.id),
  ])
  return Response.json({ invites: invites!.results as Family["invites"], devices: (devices!.results as Family["devices"]).map((d) => ({ ...d, here: d.id === me.session })) } satisfies Family)
}

const withdraw: Handler = async (c) => {
  adult(c)
  await c.env.DB.prepare("DELETE FROM invite WHERE hash = ? AND used IS NULL").bind(await idOf(c)).run()
  return Response.json({ ok: true })
}

/** A lost phone: out at once, no more messages on it, and its fingerprint opens nothing. */
const signOut: Handler = async (c) => {
  const me = signedIn(c), id = await idOf(c), { DB } = c.env
  const s = await DB.prepare("SELECT member FROM session WHERE hash = ? AND (? OR member = ?)").bind(id, me.role === "adult" ? 1 : 0, me.id).first<{ member: string }>()
  if (!s) throw new Refused(404, "unknown")
  // where we do not know which device it was, it goes too: the phones still in register again when they open
  await DB.batch([
    ...["push", "passkey"].map((t) => DB.prepare(`DELETE FROM ${t} WHERE session = ? OR (session IS NULL AND member = ?)`).bind(id, s.member)),
    DB.prepare("DELETE FROM session WHERE hash = ?").bind(id),
  ])
  return Response.json({ ok: true })
}

/** Out of the home. Never oneself, and only while whoever asks is still in: so an adult always remains, also when two remove each other. */
const remove: Handler = async (c) => {
  const me = adult(c), id = await idOf(c), { DB } = c.env
  const [, gone] = await DB.batch([
    DB.prepare("UPDATE counter SET rev = rev + 1"),
    DB.prepare("UPDATE member SET removed = 1, rev = (SELECT rev FROM counter) WHERE id = ?1 AND id <> ?2 AND removed = 0 AND EXISTS (SELECT 1 FROM member WHERE id = ?2 AND removed = 0)").bind(id, me.id),
    ...["session", "push", "passkey", "pin"].map((t) => DB.prepare(`DELETE FROM ${t} WHERE member IN (SELECT id FROM member WHERE id = ? AND removed = 1)`).bind(id)),
  ])
  if (!gone?.meta.changes) throw new Refused(404, "unknown")
  return Response.json({ ok: true })
}

export const familyRoutes: Record<string, Handler> = { "GET /api/family": show, "DELETE /api/invite": withdraw, "DELETE /api/device": signOut, "DELETE /api/member": remove }
