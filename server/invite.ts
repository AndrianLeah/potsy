// The way into a family: a link for one person, once, for 7 days.
import { langOf, signIn } from "./auth.ts"
import { COUNT, REV } from "./count.ts"
import { cameIn } from "./doors.ts"
import type { Env } from "./env.ts"
import { adult, type Handler, read, Refused, words } from "./http.ts"
import { DAY, hash, newToken } from "./token.ts"

const createInvite: Handler = async (c) => {
  const me = adult(c), body = await read(c), token = newToken(), now = Date.now(), expires = now + 7 * DAY, link = `${c.url.origin}/i/${token}`
  // the old link cannot be shown again, since only its mark is here: a new one takes its place
  if (body.again !== undefined) {
    const { meta } = await c.env.DB.prepare('UPDATE invite SET hash = ?, "by" = s.person, held = s."by", created = ?, expires = ? FROM session s WHERE s.hash = ? AND invite.hash = ? AND home = ? AND used IS NULL').bind(await hash(token), now, expires, me.session, String(body.again), me.home).run()
    if (!meta.changes) throw new Refused(404, "invite-unknown")
    return Response.json({ link, expires })
  }
  const name = words(body.name, "name")
  if (body.role !== "adult" && body.role !== "young") throw new Refused(400, "role")
  const { meta } = await c.env.DB.prepare('INSERT INTO invite (hash, home, name, role, "by", held, created, expires) SELECT ?, ?, ?, ?, person, "by", ?, ? FROM session WHERE hash = ?')
    .bind(await hash(token), me.home, name, body.role, now, expires, me.session).run()
  if (!meta.changes) throw new Refused(401, "signed-out")
  return Response.json({ link, expires })
}

interface Invite { home: string; family: string | null; name: string; from: string; /** Whoever sent it is still an adult there. */ good: number; used: number | null; expires: number; /** Whoever asks is in that family. */ inside: number; /** And came in with this very link. */ his: number | null }

/** What a link says to whoever asks. For the one who came in with it, it still opens that family: the network may have taken the first answer away, or they tap it once more. */
async function openInvite(env: Env, token: string, person: string | undefined): Promise<{ key: string; invite: Invite }> {
  const key = await hash(token)
  const invite = await env.DB.prepare(
    `SELECT i.home, h.name AS family, i.name, m.name AS "from", m.role = 'adult' AND m.removed = 0 AS good, i.used, i.expires, p.id IS NOT NULL AS inside, i.person = p.id AS his
     FROM invite i JOIN home h ON h.id = i.home AND h.removed = 0 JOIN member m ON m.home = i.home AND m.id = i."by" LEFT JOIN member p ON p.home = i.home AND p.id = ?2 AND p.removed = 0 WHERE i.hash = ?1`,
  ).bind(key, person ?? null).first<Invite>()
  if (invite?.his) return { key, invite }
  if (!invite?.good) throw new Refused(404, "invite-unknown")
  if (invite.used) throw new Refused(410, "invite-used")
  if (invite.expires <= Date.now()) throw new Refused(410, "invite-expired")
  return { key, invite }
}

/** Only looks: chat apps open links by themselves to show a preview. */
const showInvite: Handler = async (c, token) => {
  const { invite: { home, from, name, family, inside } } = await openInvite(c.env, token, c.person?.id)
  // whoever is in it already has nothing to answer: which one it is, to open it
  return Response.json({ from, name, family, ...(inside ? { in: home } : {}) })
}

/** Whoever is signed in joins with the account they have, the others make one. */
const join: Handler = async (c) => {
  const body = await read(c), known = c.person, name = known ? "" : words(body.name, "name"), id = known?.id ?? crypto.randomUUID(), { DB } = c.env
  const { key, invite: { home, inside, his } } = await openInvite(c.env, String(body.invite ?? ""), known?.id)
  if (his) return Response.json({ id, home })
  if (inside) throw new Refused(409, "already-in")
  const device = known ? null : await signIn(DB, body.device, "person", "id = ?", id)
  // The invitation names who took it, and only that person is added: of two at once, one gets in.
  const [taken] = await DB.batch([
    DB.prepare("UPDATE invite SET used = ?, person = ? WHERE hash = ? AND home = ? AND used IS NULL").bind(Date.now(), id, key, home),
    DB.prepare(COUNT),
    ...(known ? [] : [DB.prepare("INSERT INTO person (id, name, lang) SELECT person, ?, ? FROM invite WHERE hash = ? AND home = ? AND person = ?").bind(name, langOf(body.lang), key, home, id)]),
    // someone who was in this family before comes back
    DB.prepare(`INSERT INTO member (home, id, rev, name, role) SELECT i.home, p.id, ${REV}, p.name, i.role FROM invite i JOIN person p ON p.id = i.person WHERE i.hash = ? AND i.home = ? AND i.person = ?
      ON CONFLICT (home, id) DO UPDATE SET rev = excluded.rev, name = excluded.name, role = excluded.role, removed = 0 WHERE removed = 1`).bind(key, home, id),
    ...(known ? cameIn(DB, home, known.session) : []), ...(device ? [device.open] : []),
  ])
  if (!taken?.meta.changes) throw new Refused(410, "invite-used")
  return Response.json({ id, home }, device ? { headers: { "set-cookie": device.cookie } } : {})
}

const withdraw: Handler = async (c) => {
  const me = adult(c)
  await c.env.DB.prepare("DELETE FROM invite WHERE hash = ? AND home = ? AND used IS NULL").bind(String((await read(c)).id ?? ""), me.home).run()
  return Response.json({ ok: true })
}

export const inviteRoutes: Record<string, Handler> = { "POST /api/invite": createInvite, "GET /api/invite/": showInvite, "DELETE /api/invite": withdraw, "POST /api/join": join }
