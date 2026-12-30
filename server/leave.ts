// Out of a family: leaving it, putting it in the bin, taking it back, and after its week there nothing of it is left.
import { oweFamily } from "./copy.ts"
import { COUNT, REV } from "./count.ts"
import { othersIn, outEverywhere, wentOut } from "./doors.ts"
import type { Env } from "./env.ts"
import { binnedAfter, every } from "./families.ts"
import { account, adult, type Handler, read, Refused, signedIn } from "./http.ts"
import { unseen } from "./picture.ts"

/** While another adult remains, and has a way in that does not close behind whoever leaves: also when two leave at the same moment, one of them stays. Someone young holds nobody's phone. */
const leave: Handler = async (c) => {
  const me = signedIn(c), { DB } = c.env, others = "SELECT 1 FROM member WHERE home = ?1 AND id <> ?2 AND role = 'adult' AND removed = 0"
  const [, gone] = await DB.batch([
    DB.prepare(COUNT),
    DB.prepare(`UPDATE member SET removed = 1, rev = ${REV} WHERE home = ?1 AND id = ?2 AND removed = 0 AND EXISTS (${others}) AND (role = 'young' OR ${othersIn("?3")})`).bind(me.home, me.id, Date.now()),
    ...wentOut(DB, me.home, me.session), ...unseen(DB),
  ])
  if (!gone?.meta.changes) throw new Refused(409, (await DB.prepare(others).bind(me.home, me.id).first()) ? "others-out" : "last-adult")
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
    DB.prepare(`UPDATE home SET removed = 0, rev = ${REV} WHERE id = ?1 AND removed > ?3 AND EXISTS (SELECT 1 FROM member WHERE home = ?1 AND id = ?2 AND role = 'adult' AND removed = 0)`).bind(String(id ?? ""), me.id, binnedAfter(Date.now())),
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
    ...outEverywhere(DB), ...unseen(DB),
    DB.prepare(`DELETE FROM person WHERE NOT EXISTS (SELECT 1 FROM member WHERE id = person.id ${every("whoever was once in one still has a name there")})`),
  ])
}
/** Every half hour: those whose week is over, each by itself. What goes wrong with one is tried again in the next run, and holds up nobody. */
export async function clear(env: Env, at: number): Promise<void> {
  const { results: over } = await env.DB.prepare(`SELECT id FROM home WHERE removed > 0 AND removed <= ? ${every("the week in the bin ends in each")}`).bind(binnedAfter(at)).all<{ id: string }>()
  for (const { id } of over) try { await forget(env, id) } catch (e) { console.warn("clear", String(e)) }
}
