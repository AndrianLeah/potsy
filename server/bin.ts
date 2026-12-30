// What is left of a plant after its week in the bin, or once someone empties it: that it is gone, so that every phone hears of it.
import { BIN } from "../shared/types.ts"
import { COUNT, REV } from "./count.ts"
import type { Env } from "./env.ts"
import { every } from "./families.ts"
import { adult, type Handler, read, Refused } from "./http.ts"
import { listed } from "./photos.ts"
import { GONE, isId, TAKEN } from "./sync.ts"

async function forget(env: Env, home: string, plants: string[]): Promise<void> {
  // only from the bin: one put back meanwhile stays
  const these = "home = ?2 AND id IN (SELECT value FROM json_each(?1)) AND removed > 1", ids = JSON.stringify(plants)
  await env.DB.batch([
    env.DB.prepare(COUNT),
    env.DB.prepare(`DELETE FROM answer WHERE home = ?2 AND plant IN (SELECT id FROM plant WHERE ${these})`).bind(ids, home),
    env.DB.prepare(`UPDATE plant SET rev = ${REV}, name = '', type = NULL, species = NULL, wild = NULL, place = NULL, near = NULL, photo = NULL, ask = NULL, still = NULL, amount = NULL, ended = NULL, removed = 1 WHERE ${these}`).bind(ids, home),
  ])
}
/** Photos live in another database, which cannot be part of the same step: those of the plants that are gone, and those someone took away; also the ones that arrived late, or were left when something went wrong. */
export async function sweep(env: Env): Promise<void> {
  const all = every("what is gone goes wherever it was")
  const [plants, photos] = (await env.DB.batch<{ id: string }>([env.DB.prepare(`SELECT id FROM plant WHERE ${GONE} ${all}`), env.DB.prepare(`SELECT id FROM answer WHERE ${TAKEN} ${all}`)])).map((r) => JSON.stringify(r.results.map((x) => x.id)))
  if (plants === "[]" && photos === "[]") return
  // one that may be in the backup is to go from there too, and from its older versions; noted first: whatever stops this halfway, it is not forgotten
  if (await env.PHOTOS.prepare(`SELECT 1 FROM photo WHERE copied <> 0 AND id IN (SELECT value FROM json_each(?)) LIMIT 1 ${all}`).bind(photos).first()) await env.DB.prepare(`INSERT OR REPLACE INTO owed (file, rev) SELECT value, ${REV} FROM json_each('["all", "history"]')`).run()
  await env.PHOTOS.prepare(`DELETE FROM photo WHERE plant IN (SELECT value FROM json_each(?)) OR id IN (SELECT value FROM json_each(?)) ${all}`).bind(plants, photos).run()
}
/** Photos of before the list of them, a hundred at a time. */
async function list(env: Env): Promise<void> {
  const all = every("photos of before the list of them")
  const { results: photos } = await env.PHOTOS.prepare(`SELECT id, home, plant, min(at, ?) AS at, member FROM photo WHERE listed = 0 LIMIT 100 ${all}`).bind(Date.now()).all<{ id: string; home: string; plant: string; at: number; member: string }>()
  if (!photos.length) return
  await listed(env, photos)
  await env.PHOTOS.prepare(`UPDATE photo SET listed = 1 WHERE id IN (SELECT value FROM json_each(?)) ${all}`).bind(JSON.stringify(photos.map((p) => p.id))).run()
}

/** Every half hour: those whose week is over. First, those the server of before removed while the new one was on its way: their week starts now. */
export async function tidy(env: Env, at: number): Promise<void> {
  const all = every("the week in the bin ends in each")
  await env.DB.batch([
    env.DB.prepare(`${COUNT} WHERE EXISTS (SELECT 1 FROM plant WHERE removed = 1 AND NOT (${GONE}) ${all})`),
    env.DB.prepare(`UPDATE plant SET rev = ${REV}, removed = ? WHERE removed = 1 AND NOT (${GONE}) ${all}`).bind(at),
  ])
  const { results: over } = await env.DB.prepare(`SELECT home, json_group_array(id) AS plants FROM plant WHERE removed > 1 AND removed <= ? ${all} GROUP BY home`).bind(at - BIN).all<{ home: string; plants: string }>()
  // each family by itself: what goes wrong with one is tried again in the next run, and holds up nobody
  for (const { home, plants } of over) try { await forget(env, home, JSON.parse(plants) as string[]) } catch (e) { console.warn("tidy", String(e)) }
  await sweep(env)
  await list(env)
}

/** Says which plants: someone else may have put another one in while the question was on the screen. */
const empty: Handler = async (c) => {
  const me = adult(c), { plants } = await read(c)
  if (!Array.isArray(plants) || !plants.every(isId)) throw new Refused(400, "broken")
  await forget(c.env, me.home, plants)
  await sweep(c.env)
  return Response.json({ ok: true })
}
export const binRoutes: Record<string, Handler> = { "DELETE /api/bin": empty }
