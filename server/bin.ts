// What is left of a plant after its week in the bin, or once someone empties it: that it is gone, so that every phone hears of it.
import { BIN } from "../shared/types.ts"
import type { Env } from "./env.ts"
import { type Handler, read, Refused, signedIn } from "./http.ts"
import { GONE, isId } from "./sync.ts"

async function forget(env: Env, plants: string[]): Promise<void> {
  // only from the bin: one put back meanwhile stays
  const these = "id IN (SELECT value FROM json_each(?1)) AND removed > 1", ids = JSON.stringify(plants)
  await env.DB.batch([
    env.DB.prepare("UPDATE counter SET rev = rev + 1"),
    env.DB.prepare(`DELETE FROM answer WHERE plant IN (SELECT id FROM plant WHERE ${these})`).bind(ids),
    env.DB.prepare(`UPDATE plant SET rev = (SELECT rev FROM counter), name = '', type = NULL, species = NULL, wild = NULL, place = NULL, photo = NULL, ask = NULL, still = NULL, amount = NULL, ended = NULL, removed = 1 WHERE ${these}`).bind(ids),
  ])
}
/** Photos live in another database, which cannot be part of the same step: also those that arrived late, or were left when something went wrong. */
async function sweep(env: Env): Promise<void> {
  const { results: gone } = await env.DB.prepare(`SELECT id FROM plant WHERE ${GONE}`).all<{ id: string }>()
  if (gone.length) await env.PHOTOS.prepare("DELETE FROM photo WHERE plant IN (SELECT value FROM json_each(?))").bind(JSON.stringify(gone.map((p) => p.id))).run()
}

/** Every half hour: those whose week is over. First, those the server of before removed while the new one was on its way: their week starts now. */
export async function tidy(env: Env, at: number): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(`UPDATE counter SET rev = rev + 1 WHERE EXISTS (SELECT 1 FROM plant WHERE removed = 1 AND NOT (${GONE}))`),
    env.DB.prepare(`UPDATE plant SET rev = (SELECT rev FROM counter), removed = ? WHERE removed = 1 AND NOT (${GONE})`).bind(at),
  ])
  const { results: over } = await env.DB.prepare("SELECT id FROM plant WHERE removed > 1 AND removed <= ?").bind(at - BIN).all<{ id: string }>()
  if (over.length) await forget(env, over.map((p) => p.id))
  await sweep(env)
}

/** Says which plants: someone else may have put another one in while the question was on the screen. */
const empty: Handler = async (c) => {
  if (signedIn(c).role !== "adult") throw new Refused(403, "adults-only")
  const { plants } = await read(c)
  if (!Array.isArray(plants) || !plants.every(isId)) throw new Refused(400, "broken")
  await forget(c.env, plants)
  await sweep(c.env)
  return Response.json({ ok: true })
}
export const binRoutes: Record<string, Handler> = { "DELETE /api/bin": empty }
