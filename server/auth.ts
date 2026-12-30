// Who is asking: the account, its devices, and the first home.
import { FIRST } from "../shared/families.ts"
import { LANGS, pickLang } from "../shared/langs.ts"
import { COUNT, REV } from "./count.ts"
import { signedOut } from "./doors.ts"
import type { Env } from "./env.ts"
import { alive, binnedAfter, every } from "./families.ts"
import type { Account } from "../shared/types.ts"
import { type Handler, type Me, type Person, read, Refused, words } from "./http.ts"
import { DAY, hash, MINUTE, newToken, YEAR } from "./token.ts"

const cookie = (token: string, seconds = YEAR / 1000) => `s=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${seconds}`
const tokenOf = (request: Request) => /(?:^|;\s*)s=([\w-]+)/.exec(request.headers.get("cookie") ?? "")?.[1]
export const deviceOf = (value: unknown) => (typeof value === "string" ? value.slice(0, 40) : "")
export const langOf = (value: unknown) => pickLang(typeof value === "string" ? [value] : LANGS)

/** Who is asking, and as whom in the family that `x-home` names; an app of before several families names none. Once a day of use the session starts its year again, and `renewed` is the cookie to send back. */
export async function who(request: Request, env: Env): Promise<{ person: Person | null; me: Me | null; renewed?: string }> {
  const token = tokenOf(request), nobody = { person: null, me: null }
  if (!token) return nobody
  const now = Date.now(), key = await hash(token), home = request.headers.get("x-home") ?? FIRST
  const s = await env.DB.prepare(
    `SELECT s.person AS id, s.seen, (SELECT m.role FROM member m JOIN home h ON h.id = m.home AND h.removed = 0 WHERE m.home = ?3 AND m.id = s.person AND m.removed = 0) AS role
     FROM session s WHERE s.hash = ?1 AND s.expires > ?2 AND ${alive("s.person")}`,
  ).bind(key, now, home).first<{ id: string; seen: number; role: Me["role"] | null }>()
  if (!s) return nobody
  const person: Person = { id: s.id, session: key }, asking = { person, me: s.role && { ...person, home, role: s.role } }
  if (now - s.seen <= DAY) return asking
  await env.DB.prepare("UPDATE session SET seen = ?, expires = ? WHERE hash = ?").bind(now, now + YEAR, key).run()
  return { ...asking, renewed: cookie(token) }
}

/** What lets a device in: a person just written, a PIN, or a finger. The last two know who else may hold it: see doors.ts. */
const WAYS = { person: "id, NULL", pin: 'person, "by"', passkey: 'person, "by"' }
/** A new session: its cookie, its mark, and the statement that opens it, for the same step as what lets it in. If that does not stand any more nothing opens; else the statement says who came in. */
export async function signIn(DB: D1Database, device: unknown, way: keyof typeof WAYS, where: string, ...values: unknown[]): Promise<{ cookie: string; key: string; open: D1PreparedStatement }> {
  const token = newToken(), now = Date.now(), key = await hash(token)
  const open = DB.prepare(`INSERT INTO session (person, "by", hash, device, created, seen, expires) SELECT ${WAYS[way]}, ?, ?, ?, ?, ? FROM ${way} WHERE ${where} RETURNING person`).bind(key, deviceOf(device), now, now, now + YEAR, ...values)
  return { cookie: cookie(token), key, open }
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
  const device = await signIn(DB, body.device, "person", "id = ?", id)
  const made = await DB.batch([
    DB.prepare(COUNT),
    DB.prepare(`INSERT INTO home (id, rev) SELECT ?, ${REV} ${empty} ON CONFLICT DO NOTHING`).bind(FIRST),
    DB.prepare(`INSERT INTO person (id, name, lang) SELECT ?, ?, ? ${empty}`).bind(id, name, langOf(body.lang)),
    DB.prepare(`INSERT INTO member (home, id, rev, name, role) SELECT ?, ?, ${REV}, ?, 'adult' ${empty}`).bind(FIRST, id, name),
    device.open,
  ])
  if (!made.at(-1)!.results.length) throw new Refused(409, "home-exists")
  return Response.json({ id, home: FIRST }, { headers: { "set-cookie": device.cookie } })
}

const showMe: Handler = async (c) => {
  const { DB } = c.env
  if (!c.person) return Response.json({ error: "signed-out", home: (await DB.prepare(`SELECT 1 FROM home ${every("whether anybody is here yet")}`).first()) !== null }, { status: 401 })
  const [who, found] = await DB.batch([
    DB.prepare("SELECT id, name, lang FROM person WHERE id = ?").bind(c.person.id),
    DB.prepare(`SELECT h.id, h.name, h.removed, m.role, m.name AS mine, m.remind, m.remind_at FROM member m JOIN home h ON h.id = m.home WHERE m.id = ? AND m.removed = 0 AND (h.removed = 0 OR h.removed > ?) ${every("the list of those one is in")} ORDER BY h.rowid`).bind(c.person.id, binnedAfter(Date.now())),
  ])
  const known = found!.results as (Account["families"][number] & { mine: string; remind: number; remind_at: string })[]
  // of one in the bin a young person only hears that it is closed
  const shown = (f: Account["families"][number]) => !f.removed || f.role === "adult", all = known.filter(shown)
  const here = all.find((f) => f.id === c.me?.home) ?? all.find((f) => !f.removed)
  return Response.json({
    ...(who!.results[0] as { id: string; name: string; lang: string }), home: null, role: null, ...(here && { home: here.id, name: here.mine, role: here.role, remind: here.remind, remind_at: here.remind_at }),
    families: all.map(({ id, name, role, removed }) => ({ id, name, role, removed })), closed: known.filter((f) => !shown(f)).map((f) => f.id),
  } satisfies Account)
}

const leave: Handler = async (c) => {
  const token = tokenOf(c.request)
  if (token) await c.env.DB.batch(signedOut(c.env.DB, await hash(token)))
  return Response.json({ ok: true }, { headers: { "set-cookie": cookie("", 0) } })
}

export const authRoutes: Record<string, Handler> = {
  "POST /api/home": createHome,
  "GET /api/me": showMe,
  "POST /api/leave": leave,
}
