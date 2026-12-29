// How much light a place gives, and whether it is right for a plant. Where the rules come from: docs/research/year.md.
import { outside } from "./base.ts"
import { careOf, monthsAt } from "./care.ts"
import type { Light } from "./common.ts"
import { summerOf, sunAt } from "./sun.ts"
import { type Near, NEARS, type Place, type Plant } from "./types.ts"

/** A room: too far from any window, a window without sun, some steps from one with some hours of it, right at that one, or with sun most of the day. Outside: shade, half shade, full sun. */
export type Shine = "dark" | "dim" | "soft" | "side" | "sunny" | "shade" | "part" | "full"
const DARK = ["N", "NE", "NW"], SUNNY = ["S", "SE", "SW"]

/** What a window gives right at it, up to 3 metres from it, and further in. */
const AWAY: Record<"dim" | "side" | "sunny", Record<Near, Shine>> = {
  sunny: { window: "sunny", near: "side", far: "dim" }, side: { window: "side", near: "soft", far: "dark" }, dim: { window: "dim", near: "dim", far: "dark" },
}

/** Of that day. Nothing when nobody has written enough of it. `near`: where in a room; without it, right at the window. */
export function shineOf(place: Pick<Place, "kind" | "sun" | "faces" | "winter">, lat: number | null, day: number, near: Near = "window"): Shine | undefined {
  const { sun, faces } = place
  if (outside(place)) { const hours = sunAt(place, lat, day); return hours === undefined ? undefined : hours > 5.5 ? "full" : hours > 2.5 ? "part" : "shade" }
  // hours in a room are from before: none may be a bright room where the sun does not come in as far as the plants
  if (!faces) return sun ? AWAY[sun >= 4 ? "sunny" : "side"][near] : undefined
  const [dark, sunny] = lat !== null && lat < 0 ? [SUNNY, DARK] : [DARK, SUNNY]
  return AWAY[dark.includes(faces) ? "dim" : sunny.includes(faces) ? "sunny" : "side"][near]
}

/** Half a year, from the longest day to the shortest: the other half is the same. */
const HALF = [0, 1, 2, 3, 4, 5, 6].map((n) => n * 30.5)
/** What a place outside is called: by its sunniest season, which near the tropics is not the summer. */
export function brightest(place: Parameters<typeof shineOf>[0], lat: number | null): Shine | undefined {
  const all = HALF.map((d) => shineOf(place, lat, summerOf(lat) + d))
  return (["full", "part", "shade"] as const).find((shine) => all.includes(shine))
}

export interface Fit { /** 0 it is wrong, 1 it will do, 2 good, 3 the best. */ score: 0 | 1 | 2 | 3; /** There is too much of it, not too little. */ much?: true }
/** Ours. */
const FIT: Record<Light, Record<Shine, Fit["score"]>> = {
  sun: { dark: 0, dim: 0, soft: 0, side: 1, sunny: 2, shade: 0, part: 1, full: 3 },
  part: { dark: 0, dim: 0, soft: 0, side: 1, sunny: 3, shade: 0, part: 3, full: 2 },
  bright: { dark: 0, dim: 0, soft: 1, side: 3, sunny: 2, shade: 2, part: 1, full: 0 },
  half: { dark: 0, dim: 1, soft: 2, side: 3, sunny: 1, shade: 3, part: 2, full: 0 },
  low: { dark: 1, dim: 3, soft: 3, side: 2, sunny: 1, shade: 3, part: 1, full: 0 },
}
export function fit(light: Light, shine: Shine): Fit {
  const score = FIT[light][shine]
  // only full sun can be too much
  return { score, ...(!score && shine === "full" && { much: true }) }
}

/** Where in this room it would be best, the nearest to the window of two that are alike. */
export function nearest(light: Light, room: Place, lat: number | null, day: number): { near: Near; fit: Fit } | undefined {
  const all = NEARS.flatMap((near) => { const shine = shineOf(room, lat, day, near); return shine ? [{ near, fit: fit(light, shine) }] : [] })
  return all.length ? all.reduce((a, b) => (b.fit.score > a.fit.score ? b : a)) : undefined
}

/** From May to September the nights are warm: ours. */
const WARM = [5, 9] as const
/** Whether it may stand there in these days: nothing when it may not, "warm" when only as long as the nights are. `cold`: the coldest night to come, if anyone knows it; `indoors`: it stands in a room now. What lives outside is never sent into one, and what has lived in one does not go out in winter, however hardy. */
export function mayStand(plant: Plant, place: Pick<Place, "kind">, lat: number | null, month: number, cold: number | undefined, indoors: boolean): "always" | "warm" | undefined {
  const { from, shelter } = careOf(plant)
  if (!outside(place)) return from === "out" && !indoors ? undefined : "always"
  if (cold !== undefined && cold < shelter) return
  const [a, b] = monthsAt(WARM, lat), warm = a <= b ? month >= a && month <= b : month >= a || month <= b
  return shelter <= 0 ? (warm || !indoors ? "always" : undefined) : warm ? "warm" : undefined
}
