// Out of a family: leaving it, putting it in the bin, taking it back, and after its week there nothing of it is left.
import { BIN } from "../shared/types.ts"
import { COUNT } from "./auth.ts"
import { oweFamily } from "./copy.ts"
import type { Env } from "./env.ts"
import { alive, every } from "./families.ts"
import { account, adult, type Handler, read, Refused, signedIn } from "./http.ts"

const REV = "(SELECT rev FROM counter)", DOORS = ["push", "passkey", "pin", "session"] as const

/** After someone was taken out: their devices forget what they were told of this family, and with their last one they are signed out everywhere. */
export const shutOut = (DB: D1Database, home: string, who: string): D1PreparedStatement[] => [
  DB.prepare("DELETE FROM told WHERE home = ?1 AND endpoint IN (SELECT p.endpoint FROM push p JOIN member m ON m.home = ?1 AND m.id = p.person AND m.removed = 1 WHERE p.person = ?2)").bind(home, who),
  ...DOORS.map((t) => DB.prepare(`DELETE FROM ${t} WHERE person = ?1 AND NOT ${alive("?1")}`).bind(who)),
]

/** While another adult remains: also when two leave at the same moment, one of them stays. */
const leave: Handler = async (c) => {
  const me = signedIn(c), { DB } = c.env
  const [, gone] = await DB.batch([
    DB.prepare(COUNT),
    DB.prepare(`UPDATE member SET removed = 1, rev = ${REV} WHERE home = ?1 AND id = ?2 AND removed = 0 AND EXISTS (SELECT 1 FROM member WHERE home = ?1 AND id <> ?2 AND role = 'adult' AND removed = 0)`).bind(me.home, me.id),
    ...shutOut(DB, me.home, me.id),
  ])
  if (!gone?.meta.changes) throw new Refused(409, "last-adult")
  return Response.json({ ok: true })
}

/** Into the bin. Nobody gets in any more, and nothing is said of it: whoever asks finds only families with `removed = 0`. */
const remove: Handler = async (c) => {
  const { home } = adult(c), { DB } = c.env
  await DB.batch([DB.prepare(COUNT), DB.prepare(`UPDATE home SET removed = ?, rev = ${REV} WHERE id = ? AND removed = 0`).bind(Date.now(), home)])
  return Response.json({ ok: true })
}
/** Out of the bin. Asked without a family open: this one is closed, and there may be no other. */
const back: Handler = async (c) => {
  const me = account(c), { id } = await read(c), { DB } = c.env
  const [, found] = await DB.batch([
    DB.prepare(COUNT),
    DB.prepare(`UPDATE home SET removed = 0, rev = ${REV} WHERE id = ?1 AND removed > 0 AND EXISTS (SELECT 1 FROM member WHERE home = ?1 AND id = ?2 AND role = 'adult' AND removed = 0)`).bind(String(id ?? ""), me.id),
  ])
  if (!found?.meta.changes) throw new Refused(404, "unknown")
  return Response.json({ ok: true })
}
export const leaveRoutes: Record<string, Handler> = { "POST /api/leave-family": leave, "DELETE /api/family": remove, "POST /api/family/back": back }

/** Everything that says it is of this family, and whoever was in no other. */
async function forget(env: Env, home: string): Promise<void> {
  const { DB } = env
  // The photos are in another database, which cannot be part of the same step: they go first, and as long as the family is there the next run begins again.
  await env.PHOTOS.prepare("DELETE FROM photo WHERE home = ?").bind(home).run()
  await DB.batch([
    DB.prepare(COUNT), ...oweFamily(env, home),
    ...["answer", "plant", "place", "weather", "warning", "told", "invite", "member"].map((t) => DB.prepare(`DELETE FROM ${t} WHERE home = ?`).bind(home)),
    DB.prepare("DELETE FROM home WHERE id = ?").bind(home),
    ...[...DOORS, "challenge"].map((t) => DB.prepare(`DELETE FROM ${t} WHERE person IS NOT NULL AND NOT ${alive(`${t}.person`)}`)),
    DB.prepare(`DELETE FROM person WHERE NOT EXISTS (SELECT 1 FROM member WHERE id = person.id ${every("whoever was once in one still has a name there")})`),
  ])
}
/** Every half hour: those whose week is over. */
export async function clear(env: Env, at: number): Promise<void> {
  const { results: over } = await env.DB.prepare(`SELECT id FROM home WHERE removed > 0 AND removed <= ? ${every("the week in the bin ends in each")}`).bind(at - BIN).all<{ id: string }>()
  for (const { id } of over) await forget(env, id)
}
