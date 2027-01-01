// What the server has to know by itself, when nobody has the app open: which plants need a look today, and what the weather does to them.
import { baseOf, spotOf } from "../shared/base.ts"
import { DAY, isoDay } from "../shared/day.ts"
import { type Last, lastOf } from "../shared/feed.ts"
import { firstDay } from "../shared/pot.ts"
import { type Sky, sky as skyOf, wear } from "../shared/sky.ts"
import type { Answer, Place, Plant, Weather } from "../shared/types.ts"
import type { Env } from "./env.ts"
import { homeOf } from "./families.ts"
import { type Handler, signedIn } from "./http.ts"

/** Older answers say nothing any more: no pot takes this long. */
const BACK = 400

export interface House { sky: Sky; today: number; plants: Plant[]; places: Map<string, Place>; /** Of each plant, the latest answer of each kind and note, the latest first. */ answers: Map<string, Answer[]>; /** Of each plant, the moment of its latest answer of each kind, and of the first. */ last: Map<string, Last> }
export async function houseAt(env: Env, home: { id: string; tz: string; lat: number | null }, now: number): Promise<House> {
  const rows = async <T>(sql: string, ...values: unknown[]) => (await env.DB.prepare(sql).bind(home.id, ...values).all<T>()).results
  const [weather, places, plants, answers] = await Promise.all([
    rows<Weather>("SELECT * FROM weather WHERE home = ? AND id > ?", isoDay(Math.floor(now / DAY) - BACK)),
    rows<Place>("SELECT * FROM place WHERE home = ? AND removed = 0"),
    rows<Plant>("SELECT * FROM plant WHERE home = ? AND removed = 0 AND ended IS NULL"),
    rows<Pick<Answer, "plant" | "id" | "kind" | "note" | "at" | "undone"> & { first: number }>("SELECT a.plant, a.id, a.kind, CASE WHEN a.kind IN ('trouble', 'better', 'same', 'seen') THEN a.note END AS note, max(a.at) AS at, min(a.at) AS first, 0 AS undone FROM plant p JOIN answer a ON a.plant = p.id AND a.home = p.home WHERE p.home = ? AND a.at > ? AND p.removed = 0 AND p.ended IS NULL AND a.undone = 0 GROUP BY 1, 3, 4", now - BACK * DAY),
  ])
  answers.sort((a, b) => b.at - a.at)
  const sky = skyOf(weather, home), of = new Map<string, typeof answers>()
  for (const a of answers) { const list = of.get(a.plant); if (list) list.push(a); else of.set(a.plant, [a]) }
  const last: House["last"] = new Map([...of].map(([plant, list]) => [plant, { ...lastOf(list), first: Math.min(...list.map((a) => a.first)) }]))
  return { sky, today: sky.clock.day(now), plants, places: new Map(places.map((p) => [p.id, p])), answers: of as unknown as House["answers"], last }
}

/** Whether to look at it today, or by a day to come. The phones work out when, from every answer; here only the days since the last one are counted, with their weather. */
export function isDue({ sky, today, places, last }: House, plant: Plant, by = today): boolean {
  const place = plant.place ? places.get(plant.place) : undefined, spot = spotOf(plant, place), l = last.get(plant.id) ?? {}
  const watered = Math.max(l.watered ?? 0, l.all ?? 0), moist = l.moist ?? 0
  if (!watered && !moist) return true
  const ask = plant.ask ?? baseOf(plant, place, sky.lat).days, limit = by + 1
  // also answered from a message, when no phone has worked it out again
  if (watered >= moist) return firstDay({ at: watered, x: 0, lo: 0 }, ask, spot, sky, limit) <= by
  const then = wear({ at: watered || moist, x: 0, lo: 0 }, moist, spot, sky), still = plant.still ?? ask
  return firstDay({ ...then, lo: then.x }, still, spot, sky, limit, () => (watered ? ask : still)) <= by
}

/** How many wait today, for the list of one's families: the phone has only the open one at hand. */
const waiting: Handler = async (c) => {
  const home = (await homeOf(c.env, signedIn(c).home))!, house = await houseAt(c.env, home, Date.now())
  return Response.json({ due: house.plants.filter((p) => isDue(house, p)).length })
}
export const houseRoutes: Record<string, Handler> = { "GET /api/due": waiting }
