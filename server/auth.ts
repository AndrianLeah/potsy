// Who is asking: the account, its devices, and the first home.
import { LANGS, pickLang } from "../shared/langs.ts"
import type { Env } from "./env.ts"
import { alive, every } from "./families.ts"
import type { Account } from "../shared/types.ts"
import { type Handler, type Me, type Person, read, Refused, words } from "./http.ts"
import { DAY, hash, MINUTE, newToken, YEAR } from "./token.ts"

const cookie = (token: string, seconds = YEAR / 1000) => `s=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${seconds}`
const tokenOf = (request: Request) => /(?:^|;\s*)s=([\w-]+)/.exec(request.headers.get("cookie") ?? "")?.[1]
export const deviceOf = (value: unknown) => (typeof value === "string" ? value.slice(0, 40) : "")
/** The family of the setup code, and of every app that says none. */
const FIRST = "home"
/** Before a new member: the phones already in learn of them at the next exchange. */
export const COUNT = "UPDATE counter SET rev = rev + 1"
export const langOf = (value: unknown) => pickLang(typeof value === "string" ? [value] : LANGS)

/** Who is asking, and as whom in the family that `x-home` names; an app of before several families names none. Once a day of use the session starts its year again, and `renewed` is the cookie to send back. */
export async function who(request: Request, env: Env): Promise<{ person: Person | null; me: Me | null; renewed?: string }> {
  const token = tokenOf(request), nobody = { person: null, me: null }
  if (!token) return nobody
  const now = Date.now(), key = await hash(token), home = request.headers.get("x-home") ?? FIRST
  const s = await env.DB.prepare(
    `SELECT s.person AS id, s."by", s.seen, (SELECT m.role FROM member m JOIN home h ON h.id = m.home AND h.removed = 0 WHERE m.home = ?3 AND m.id = s.person AND m.removed = 0) AS role
     FROM session s WHERE s.hash = ?1 AND s.expires > ?2 AND ${alive("s.person")}`,
  ).bind(key, now, home).first<{ id: string; by: string | null; seen: number; role: Me["role"] | null }>()
  if (!s) return nobody
  const person: Person = { id: s.id, session: key, by: s.by }, asking = { person, me: s.role && { ...person, home, role: s.role } }
  if (now - s.seen <= DAY) return asking
  await env.DB.prepare("UPDATE session SET seen = ?, expires = ? WHERE hash = ?").bind(now, now + YEAR, key).run()
  return { ...asking, renewed: cookie(token) }
}

/** Opens a session and gives its cookie. `finger`: the key it came in with, which now belongs to this session. `by`: see `Person`. */
export async function signIn(env: Env, person: string, device: string, { finger, by = null }: { finger?: string; by?: string | null } = {}): Promise<string> {
  const token = newToken(), now = Date.now(), key = await hash(token)
  await env.DB.batch([
    env.DB.prepare('INSERT INTO session (hash, person, device, created, seen, expires, "by") VALUES (?, ?, ?, ?, ?, ?, ?)').bind(key, person, deviceOf(device), now, now, now + YEAR, by),
    ...(finger ? [env.DB.prepare("UPDATE passkey SET session = ? WHERE id = ?").bind(key, finger)] : []),
  ])
  return cookie(token)
}
/**
 * These people have just entered a family. Whoever made a PIN for one of them may hold the device that came in with it, or the PIN itself,
 * and would now see that family too: unless they are an adult there, both go. The device that asks stays.
 */
export function closeDoors(DB: D1Database, home: string, people: string[], here: string): D1PreparedStatement[] {
  const from = (table: string) => `FROM ${table} WHERE person IN (SELECT id FROM member WHERE home = ?1 AND removed = 0 AND id IN (SELECT value FROM json_each(?2))) AND "by" NOT IN (SELECT id FROM member WHERE home = ?1 AND role = 'adult' AND removed = 0)`
  const ids = JSON.stringify(people)
  return [
    DB.prepare(`DELETE ${from("pin")}`).bind(home, ids),
    ...["push", "passkey"].map((t) => DB.prepare(`DELETE FROM ${t} WHERE session IN (SELECT hash ${from("session")} AND hash <> ?3)`).bind(home, ids, here)),
    DB.prepare(`DELETE ${from("session")} AND hash <> ?3`).bind(home, ids, here),
  ]
}

/**
 * Takes one of the 10 tries that setup codes and PINs share every 10 minutes, before looking at the code:
 * so many tries sent together cannot slip through. Gives back how to return it when the code was right.
 */
export async function takeTry(env: Env): Promise<() => Promise<void>> {
  const now = Date.now(), from = now - 10 * MINUTE
  const [, taken] = await env.DB.batch<{ id: number }>([
    env.DB.prepare("DELETE FROM attempt WHERE at <= ?").bind(from),
    env.DB.prepare("INSERT INTO attempt (at) SELECT ? WHERE (SELECT count(*) FROM attempt) < 10 RETURNING rowid AS id").bind(now),
  ])
  const id = taken?.results[0]?.id
  if (id === undefined) throw new Refused(429, "too-many")
  return async () => { await env.DB.prepare("DELETE FROM attempt WHERE rowid = ?").bind(id).run() }
}

const createHome: Handler = async (c) => {
  const body = await read(c), name = words(body.name, "name"), code = c.env.SETUP_CODE ?? ""
  const giveBack = await takeTry(c.env)
  if ((await hash(String(body.setup ?? ""))) !== (await hash(code))) throw new Refused(403, "setup-wrong")
  await giveBack()
  if (code.length < 16) throw new Refused(403, "setup-short")

  const id = crypto.randomUUID(), empty = `WHERE NOT EXISTS (SELECT 1 FROM member ${every("the setup code is for a server where nobody is yet")})`, { DB } = c.env
  const made = await DB.batch([
    DB.prepare(COUNT),
    DB.prepare(`INSERT INTO home (id, rev) SELECT ?, (SELECT rev FROM counter) ${empty} ON CONFLICT DO NOTHING`).bind(FIRST),
    DB.prepare(`INSERT INTO person (id, name, lang) SELECT ?, ?, ? ${empty}`).bind(id, name, langOf(body.lang)),
    DB.prepare(`INSERT INTO member (home, id, rev, name, role) SELECT ?, ?, (SELECT rev FROM counter), ?, 'adult' ${empty}`).bind(FIRST, id, name),
  ])
  if (!made.at(-1)!.meta.changes) throw new Refused(409, "home-exists")
  return Response.json({ id, home: FIRST }, { headers: { "set-cookie": await signIn(c.env, id, deviceOf(body.device)) } })
}

const showMe: Handler = async (c) => {
  const { DB } = c.env
  if (!c.person) return Response.json({ error: "signed-out", home: (await DB.prepare(`SELECT 1 FROM home ${every("whether anybody is here yet")}`).first()) !== null }, { status: 401 })
  const [who, found] = await DB.batch([
    DB.prepare("SELECT id, name, lang FROM person WHERE id = ?").bind(c.person.id),
    DB.prepare(`SELECT h.id, h.name, h.removed, m.role, m.name AS mine, m.remind, m.remind_at FROM member m JOIN home h ON h.id = m.home WHERE m.id = ? AND m.removed = 0 AND (h.removed = 0 OR m.role = 'adult') ${every("the list of those one is in")} ORDER BY h.rowid`).bind(c.person.id),
  ])
  const all = found!.results as (Account["families"][number] & { mine: string; remind: number; remind_at: string })[]
  const here = all.find((f) => f.id === c.me?.home) ?? all.find((f) => !f.removed)
  return Response.json({
    ...(who!.results[0] as { id: string; name: string; lang: string }), home: null, role: null, ...(here && { home: here.id, name: here.mine, role: here.role, remind: here.remind, remind_at: here.remind_at }),
    families: all.map(({ id, name, role, removed }) => ({ id, name, role, removed })),
  } satisfies Account)
}

const leave: Handler = async (c) => {
  const token = tokenOf(c.request)
  if (token) await c.env.DB.prepare("DELETE FROM session WHERE hash = ?").bind(await hash(token)).run()
  return Response.json({ ok: true }, { headers: { "set-cookie": cookie("", 0) } })
}

export const authRoutes: Record<string, Handler> = {
  "POST /api/home": createHome,
  "GET /api/me": showMe,
  "POST /api/leave": leave,
}
