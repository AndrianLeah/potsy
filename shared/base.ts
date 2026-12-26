import type { Level } from "./predict.ts"
import type { Place, Plant } from "./types.ts"

/** How long to wait before asking: "thirsty" suffers when dry, "dry" rots when wet. */
export type Kind = "thirsty" | "normal" | "dry"
interface Base { /** Days between two waterings in a medium pot, in the season it grows. */ days: number; /** Where those days were counted: in a room, or on a balcony in summer. */ from: "in" | "out"; kind: Kind; /** Below these degrees it comes inside, or is covered. */ shelter: number }

/** Each value with its source, or marked as ours, in docs/research/drying.md. */
export const BASE: Record<NonNullable<Plant["type"]>, Base> = {
  succulent: { days: 17, from: "in", kind: "dry", shelter: 7 },
  tropical: { days: 7, from: "in", kind: "normal", shelter: 10 },
  climber: { days: 7, from: "in", kind: "normal", shelter: 10 },
  palm: { days: 7, from: "in", kind: "normal", shelter: 10 },
  fern: { days: 3, from: "in", kind: "thirsty", shelter: 10 },
  orchid: { days: 7, from: "in", kind: "normal", shelter: 13 },
  flowers: { days: 2, from: "out", kind: "normal", shelter: 5 },
  bulb: { days: 7, from: "in", kind: "normal", shelter: 10 },
  herb: { days: 2, from: "out", kind: "thirsty", shelter: 10 },
  mediterranean: { days: 5, from: "out", kind: "dry", shelter: -5 },
  shrub: { days: 2, from: "out", kind: "thirsty", shelter: 5 },
  tree: { days: 4, from: "out", kind: "normal", shelter: 5 },
  leafveg: { days: 1, from: "out", kind: "thirsty", shelter: 0 },
  fruitveg: { days: 1, from: "out", kind: "thirsty", shelter: 5 },
  rootveg: { days: 2, from: "out", kind: "normal", shelter: 2 },
}
/** A plant of which nobody said what it is: a middle value, and out of the frost. */
const UNKNOWN: Base = { days: 7, from: "in", kind: "normal", shelter: 2 }
const POT: Record<Plant["pot"], number> = { small: 0.6, medium: 1, large: 1.5, bed: 2, ground: 3 }
/** A summer day on a balcony, against a typical one. */
const SUMMER = 1.4

/** Balcony or garden: the weather reaches it. */
export const outside = (place: Place | undefined): boolean => place !== undefined && place.kind !== "room"
export const shelterOf = (p: Plant): number => (p.type ? BASE[p.type] : UNKNOWN).shelter

/** Where the prediction starts: typical days until a check, and how much to doubt them. */
export function baseOf(plant: Plant, place: Place | undefined): { days: number; kind: Kind; level: Level } {
  const { days, from, kind } = plant.type ? BASE[plant.type] : UNKNOWN, out = outside(place)
  const there = from === "in" ? days * (out ? 0.7 : 1) : days * SUMMER * (out ? 1 : 1.5)
  const sun = out && place!.sun !== null ? 1.4 - 0.07 * Math.min(place!.sun, 10) : 1
  return { days: there * POT[plant.pot] * sun, kind, level: plant.type ? "type" : "family" }
}
