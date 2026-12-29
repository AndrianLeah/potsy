// The weather as the pots feel it. Time is counted in "typical days": a hot one counts for more than one, a cool one for less.
import { outside, shelterOf } from "./base.ts"
import { clock, type Clock, DAY, dayNumber } from "./day.ts"
import { lasts, sunAt, summerOf, type Sunny } from "./sun.ts"
import type { Home, Place, Plant, Weather } from "./types.ts"

/** The water a typical day takes from a pot outside, in mm, and the light of an average day of the year. */
const TYPICAL = 3.5, LIGHT = 13.3
/** Below this, nothing really dries outside, but no pot stays wet forever. */
const LEAST = 0.12

/** Where a pot stands, as far as the weather goes: a place is one. */
export type Spot = Pick<Place, "kind" | "rain"> & Sunny & { /** In the open ground, where the rain counts for the water it brings. */ ground?: boolean }

/** How much of the rain reaches a pot: none, all of it, or what the wind blows in: ours. */
const REACHES = [0, 1, 0.3] as const
/** How much of it reaches this one: none in a room. */
export const reaches = (spot: Pick<Place, "kind" | "rain"> | undefined): number => (outside(spot) ? REACHES[spot!.rain] ?? 0 : 0)

export interface Sky { clock: Clock; /** Where the home is. */ lat: number | null; at(day: number): Weather | undefined; /** How many typical days that day counts for. */ typical(day: number, out: boolean): number }

/** The usual water and light of a day of the year, for the days nobody measured: Milano in 2024 and 2025, turned round in the south. */
function season(day: number, lat: number): { et0: number; radiation: number } {
  const swing = Math.cos((2 * Math.PI * (day - 185)) / 365.25) * Math.max(-1, Math.min(1, lat / 45))
  return { et0: 2.5 + 2.15 * swing, radiation: LIGHT + 9.6 * swing }
}
export function sky(rows: Iterable<Weather>, home: Pick<Home, "lat" | "tz">): Sky {
  const days = new Map<number, Weather>()
  for (const w of rows) days.set(dayNumber(w.id), w)
  const at = (day: number) => days.get(day)
  return {
    clock: clock(home.tz), lat: home.lat, at,
    typical(day, out) {
      const w = at(day) ?? season(day, home.lat ?? 45)
      return out ? Math.max(LEAST, w.et0 / TYPICAL) : 0.7 + (0.3 * w.radiation) / LIGHT
    },
  }
}

/** Where a pot stands: typical days since it was full, as counted at a moment, and until when it was surely still moist. */
export interface Wear { at: number; x: number; lo: number }
/** The same pot, later. Rain counts at the end of its day: 3 mm start to help, 10 fill a pot, and the ground takes back as many days as it got water for. */
export function wear(from: Wear, until: number, spot: Spot | undefined, { clock, at, typical, lat }: Sky): Wear {
  const out = outside(spot), wet = reaches(spot), sun = (day: number) => (out ? sunAt(spot!, lat, day) : undefined), summer = sun(summerOf(lat))
  // the base counts with the sun of the summer: with less of it the same day dries less
  const pace = (day: number) => (summer === undefined ? 1 : lasts(summer) / lasts(sun(day)!))
  let { x, lo } = from
  for (let day = clock.day(from.at), begins = clock.start(day); begins < until && until > from.at; day++) {
    const ends = clock.start(day + 1), rain = until >= ends ? wet * (at(day)?.rain ?? 0) : 0
    x += typical(day, out) * pace(day) * ((Math.min(ends, until) - Math.max(begins, from.at)) / (ends - begins))
    if (rain >= 3) { x = spot!.ground ? Math.max(0, x - rain / TYPICAL) : rain >= 10 ? 0 : x * (1 - rain / 12); lo = Math.min(lo, x) }
    begins = ends
  }
  return { at: Math.max(from.at, until), x, lo }
}

/** The day in whose first hours the coming night is at its coldest. */
export const night = ({ clock }: Sky, now: number): number => { const today = clock.day(now); return now - clock.start(today) < DAY / 3 ? today : today + 1 }
/** Whether it went on without a break from that night to the one before this. A night nobody measured is a break. */
export const goesOn = (from: number | undefined, to: number, { at }: Sky, still: (w: Weather) => boolean): boolean => {
  if (from === undefined) return false
  for (let d = from; d < to; d++) { const w = at(d); if (!w || !still(w)) return false }
  return true
}
/** The plants outside that cannot stand that night. `done`: the night for which each was already brought in, which holds for the whole cold spell. */
export function cold(plants: Iterable<Plant>, places: ReadonlyMap<string, Place>, done: ReadonlyMap<string, number>, sky: Sky, night: number): Plant[] {
  const low = sky.at(night)?.tmin
  if (low === undefined) return []
  return [...plants].filter((p) => {
    const place = p.place ? places.get(p.place) : undefined, shelter = shelterOf(p)
    return !p.removed && !place?.removed && outside(place) && low < shelter && !goesOn(done.get(p.id), night, sky, (w) => w.tmin < shelter)
  })
}
/** From this forecast maximum on, a hot day is announced. */
export const HOT = 35
