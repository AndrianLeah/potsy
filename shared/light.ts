// How much light a place gives, and whether it is right for a plant. Where the rules come from: docs/research/year.md.
import { outside } from "./base.ts"
import { careOf, monthsAt } from "./care.ts"
import type { Light } from "./common.ts"
import type { Place, Plant } from "./types.ts"

/** A room: a window without sun, with some hours of it, or with sun most of the day. Outside: shade, half shade, full sun. */
export type Shine = "dim" | "side" | "sunny" | "shade" | "part" | "full"
const DARK = ["N", "NE", "NW"], SUNNY = ["S", "SE", "SW"]

/** Nothing when nobody has written enough of it. */
export function shineOf(place: Pick<Place, "kind" | "sun" | "faces">, lat: number | null): Shine | undefined {
  const { sun, faces } = place
  if (outside(place)) return sun === null ? undefined : sun >= 6 ? "full" : sun >= 3 ? "part" : "shade"
  if (sun !== null) return sun >= 4 ? "sunny" : sun >= 1 ? "side" : "dim"
  if (!faces) return
  const [dark, sunny] = lat !== null && lat < 0 ? [SUNNY, DARK] : [DARK, SUNNY]
  return dark.includes(faces) ? "dim" : sunny.includes(faces) ? "sunny" : "side"
}

export interface Fit { /** 0 it is wrong, 1 it will do, 2 good, 3 the best. */ score: 0 | 1 | 2 | 3; /** There is too much of it, not too little. */ much?: true }
/** Ours. */
const FIT: Record<Light, Record<Shine, Fit["score"]>> = {
  sun: { dim: 0, side: 1, sunny: 2, shade: 0, part: 1, full: 3 },
  part: { dim: 0, side: 1, sunny: 3, shade: 0, part: 3, full: 2 },
  bright: { dim: 0, side: 3, sunny: 2, shade: 2, part: 1, full: 0 },
  half: { dim: 1, side: 3, sunny: 1, shade: 3, part: 2, full: 0 },
  low: { dim: 3, side: 2, sunny: 1, shade: 3, part: 1, full: 0 },
}
export function fit(light: Light, shine: Shine): Fit {
  const score = FIT[light][shine]
  // only full sun can be too much
  return { score, ...(!score && shine === "full" && { much: true }) }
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
