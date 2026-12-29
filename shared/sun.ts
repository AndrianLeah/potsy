// How long the sun shines on a balcony or a garden: worked out from the side it faces and from where the home is, and corrected by whoever lives there.
import type { Place } from "./types.ts"

/** Where each side looks, to the east and to the north. */
const D = Math.SQRT1_2
const TOWARDS: Record<NonNullable<Place["faces"]>, readonly [number, number]> = { N: [0, 1], NE: [D, D], E: [1, 0], SE: [D, -D], S: [0, -1], SW: [-D, -D], W: [-1, 0], NW: [-D, D] }
const RAD = Math.PI / 180, YEAR = 365.25
/** The longest day of the north, counted from the first of January, and how far the earth leans. */
const LONGEST = 171, LEAN = 23.44
/** Lower than 10 degrees the sun stands behind houses and trees, and within 10 of the line of the wall it only grazes it: ours. */
const LEAST = Math.sin(10 * RAD)
/** Every so many degrees of its way: ten minutes. */
const STEP = 2.5
/** Where nobody has chosen a town. */
const MIDDLE = 45

/** From 1 at midsummer in the north to -1 at midwinter. */
const swing = (day: number) => Math.cos((2 * Math.PI * (day - LONGEST)) / YEAR)
/** How high the sun is, and how far to the east and to the north, at each step of its way through that day. */
function* path(lat: number, day: number): Generator<readonly [up: number, east: number, north: number]> {
  const at = lat * RAD, lean = LEAN * RAD * swing(day)
  for (let turn = -180 + STEP / 2; turn < 180; turn += STEP) {
    const h = turn * RAD
    yield [Math.sin(at) * Math.sin(lean) + Math.cos(at) * Math.cos(lean) * Math.cos(h), -Math.cos(lean) * Math.sin(h), Math.cos(at) * Math.sin(lean) - Math.sin(at) * Math.cos(lean) * Math.cos(h)]
  }
}
const kept = new Map<string, number>()
/** The hours of sun of that day, on this side of a house or, without one, in the open. */
function hours(faces: Place["faces"], lat: number, day: number): number {
  const date = Math.floor(((day % YEAR) + YEAR) % YEAR), key = `${faces} ${lat} ${date}`
  let is = kept.get(key)
  if (is === undefined) {
    const [e, n] = faces ? TOWARDS[faces] : [0, 0]
    is = 0
    for (const [up, east, north] of path(lat, date)) if (up > LEAST && (!faces || east * e + north * n > LEAST * Math.hypot(east, north))) is += STEP / 15
    kept.set(key, is)
  }
  return is
}
export const sunOn = (faces: NonNullable<Place["faces"]>, lat: number, day: number): number => hours(faces, lat, day)

/** The middle of the summer there, and that of the winter. */
export const summerOf = (lat: number | null): number => ((lat ?? MIDDLE) < 0 ? LONGEST + 183 : LONGEST)
export const winterOf = (lat: number | null): number => ((lat ?? MIDDLE) < 0 ? LONGEST : LONGEST + 183)

/** Where the sun of a place is known from. */
export type Sunny = Pick<Place, "kind"> & Partial<Pick<Place, "faces" | "sun" | "winter">>
/** The hours of sun of that day: what someone wrote for the summer and the winter, and for the days between them what is worked out. Nothing in a room, or where neither its side nor its hours are known. */
export function sunAt(place: Sunny, lat: number | null, day: number): number | undefined {
  const { kind, faces = null, sun = null, winter = null } = place
  if (kind === "room" || (!faces && sun === null)) return
  const at = lat ?? MIDDLE, on = (d: number) => hours(faces, at, d), [high, low] = [on(summerOf(lat)), on(winterOf(lat))]
  const most = sun ?? high
  // what stands in front of it in summer stands there in winter too
  const least = winter ?? low * (sun === null || !high ? 1 : Math.min(1, sun / high))
  // 1 in the middle of the summer, 0 in that of the winter
  const summer = (1 + (at < 0 ? -1 : 1) * swing(day)) / 2
  return Math.max(0, Math.min(24, on(day) + (most - high) * summer + (least - low) * (1 - summer)))
}

/** How much longer a pot outside lasts with so many hours of sun, against one with almost six: ours. */
export const lasts = (sun: number): number => 1.4 - 0.07 * Math.min(sun, 10)
