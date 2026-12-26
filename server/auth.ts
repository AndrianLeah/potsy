import { LANGS, pickLang } from "../shared/langs.ts"
import type { Env } from "./env.ts"
import { type Handler, type Me, read, Refused, signedIn, words } from "./http.ts"
import { DAY, hash, MINUTE, newToken, YEAR } from "./token.ts"

const cookie = (token: string, seconds = YEAR / 1000) => `s=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${seconds}`
const tokenOf = (request: Request) => /(?:^|;\s*)s=([\w-]+)/.exec(request.headers.get("cookie") ?? "")?.[1]
export const deviceOf = (value: unknown) => (typeof value === "string" ? value.slice(0, 40) : "")
/** Before a new member: the phones already in learn of them at the next exchange. */
const COUNT = "UPDATE counter SET rev = rev + 1"
export const langOf = (value: unknown) => pickLang(typeof value === "string" ? [value] : LANGS)

/** Who is asking. Once a day of use the session starts its year again, and `renewed` is the cookie to send back. */
export async function who(request: Request, env: Env): Promise<(Me & { renewed?: string }) | null> {
  const token = tokenOf(request)
  if (!token) return null
  const now = Date.now(), key = await hash(token)
  const s = await env.DB.prepare(
    "SELECT m.id, m.role, s.seen FROM session s JOIN member m ON m.id = s.member WHERE s.hash = ? AND s.expires > ? AND m.removed = 0",
  ).bind(key, now).first<Omit<Me, "session"> & { seen: number }>()
  if (!s) return null
  const me: Me & { renewed?: string } = { id: s.id, role: s.role, session: key }
  if (now - s.seen > DAY) {
    await env.DB.prepare("UPDATE session SET seen = ?, expires = ? WHERE hash = ?").bind(now, now + YEAR, key).run()
    me.renewed = cookie(token)
  }
  return me
}

/** Opens a session and gives its cookie. `finger`: the key it came in with, which now belongs to this session. */
export async function signIn(env: Env, member: string, device: string, finger = ""): Promise<string> {
  const token = newToken(), now = Date.now(), key = await hash(token)
  await env.DB.batch([
    env.DB.prepare("INSERT INTO session (hash, member, device, created, seen, expires) VALUES (?, ?, ?, ?, ?, ?)").bind(key, member, deviceOf(device), now, now, now + YEAR),
    ...(finger ? [env.DB.prepare("UPDATE passkey SET session = ? WHERE id = ?").bind(key, finger)] : []),
  ])
  return cookie(token)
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

  const id = crypto.randomUUID()
  const [, made] = await c.env.DB.batch([
    c.env.DB.prepare(COUNT),
    c.env.DB.prepare("INSERT INTO home (id, rev) SELECT 'home', (SELECT rev FROM counter) WHERE NOT EXISTS (SELECT 1 FROM home)"),
    c.env.DB.prepare("INSERT INTO member (id, rev, name, role, lang) SELECT ?, (SELECT rev FROM counter), ?, 'adult', ? WHERE NOT EXISTS (SELECT 1 FROM member)").bind(id, name, langOf(body.lang)),
  ])
  if (!made?.meta.changes) throw new Refused(409, "home-exists")
  return Response.json({ id }, { headers: { "set-cookie": await signIn(c.env, id, deviceOf(body.device)) } })
}

const createInvite: Handler = async (c) => {
  const me = signedIn(c)
  if (me.role !== "adult") throw new Refused(403, "adults-only")
  const body = await read(c), token = newToken(), now = Date.now(), expires = now + 7 * DAY, link = `${c.url.origin}/i/${token}`
  // the old link cannot be shown again, since only its mark is here: a new one takes its place
  if (body.again !== undefined) {
    const { meta } = await c.env.DB.prepare('UPDATE invite SET hash = ?, "by" = ?, created = ?, expires = ? WHERE hash = ? AND used IS NULL').bind(await hash(token), me.id, now, expires, String(body.again)).run()
    if (!meta.changes) throw new Refused(404, "invite-unknown")
    return Response.json({ link, expires })
  }
  const name = words(body.name, "name")
  if (body.role !== "adult" && body.role !== "young") throw new Refused(400, "role")
  await c.env.DB.prepare('INSERT INTO invite (hash, name, role, "by", created, expires) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(await hash(token), name, body.role, me.id, now, expires).run()
  return Response.json({ link, expires })
}

interface Invite { name: string; from: string; used: number | null; expires: number }

async function openInvite(env: Env, token: string): Promise<{ key: string; invite: Invite }> {
  const key = await hash(token)
  const invite = await env.DB.prepare('SELECT i.name, m.name AS "from", i.used, i.expires FROM invite i JOIN member m ON m.id = i."by" AND m.removed = 0 WHERE i.hash = ?').bind(key).first<Invite>()
  if (!invite) throw new Refused(404, "invite-unknown")
  if (invite.used) throw new Refused(410, "invite-used")
  if (invite.expires <= Date.now()) throw new Refused(410, "invite-expired")
  return { key, invite }
}

/** Only looks: chat apps open links by themselves to show a preview. */
const showInvite: Handler = async (c, token) => {
  const { invite } = await openInvite(c.env, token)
  return Response.json({ from: invite.from, name: invite.name })
}

const join: Handler = async (c) => {
  const body = await read(c), name = words(body.name, "name"), id = crypto.randomUUID(), now = Date.now()
  const { key } = await openInvite(c.env, String(body.invite ?? ""))
  // The invitation names who took it, and only that person is added: of two at once, one gets in.
  const [taken] = await c.env.DB.batch([
    c.env.DB.prepare("UPDATE invite SET used = ?, member = ? WHERE hash = ? AND used IS NULL").bind(now, id, key),
    c.env.DB.prepare(COUNT),
    c.env.DB.prepare("INSERT INTO member (id, rev, name, role, lang) SELECT ?, (SELECT rev FROM counter), ?, role, ? FROM invite WHERE hash = ? AND member = ?").bind(id, name, langOf(body.lang), key, id),
  ])
  if (!taken?.meta.changes) throw new Refused(410, "invite-used")
  return Response.json({ id }, { headers: { "set-cookie": await signIn(c.env, id, deviceOf(body.device)) } })
}

const showMe: Handler = async (c) => {
  if (c.me) return Response.json(await c.env.DB.prepare("SELECT id, name, role, lang, remind, remind_at FROM member WHERE id = ?").bind(c.me.id).first())
  const home = await c.env.DB.prepare("SELECT 1 FROM home").first()
  return Response.json({ error: "signed-out", home: home !== null }, { status: 401 })
}

const leave: Handler = async (c) => {
  const token = tokenOf(c.request)
  if (token) await c.env.DB.prepare("DELETE FROM session WHERE hash = ?").bind(await hash(token)).run()
  return Response.json({ ok: true }, { headers: { "set-cookie": cookie("", 0) } })
}

export const authRoutes: Record<string, Handler> = {
  "POST /api/home": createHome,
  "POST /api/invite": createInvite,
  "GET /api/invite/": showInvite,
  "POST /api/join": join,
  "GET /api/me": showMe,
  "POST /api/leave": leave,
}
