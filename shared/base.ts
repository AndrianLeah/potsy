import { careOf, type Kind } from "./care.ts"
import type { Level } from "./predict.ts"
import type { Spot } from "./sky.ts"
import { lasts, summerOf, sunAt } from "./sun.ts"
import type { Place, Plant } from "./types.ts"

const POT: Record<Plant["pot"], number> = { small: 0.6, medium: 1, large: 1.5, bed: 2, ground: 3 }
/** A summer day on a balcony, against a typical one. */
const SUMMER = 1.4

/** Balcony or garden: the weather reaches it. */
export const outside = (place: Pick<Place, "kind"> | undefined): boolean => place !== undefined && place.kind !== "room"
/** Where this plant stands. */
export const spotOf = (plant: Pick<Plant, "pot">, place: Place | undefined): Spot | undefined => (place && plant.pot === "ground" && outside(place) ? { ...place, ground: true } : place)
/** Where frost may touch a plant, the ground keeps its roots warmer than a pot, by one step of the British ratings: ours. */
const DEEP = 5
/** Below these degrees it comes inside, or is covered. */
export function shelterOf(p: Plant): number { const { shelter } = careOf(p); return p.pot === "ground" && shelter < 0 ? shelter - DEEP : shelter }

/** Where the prediction starts: typical days until a check, with the sun it has in summer, and how much to doubt them. `lat`: where the home is; `thirst`: those of a crop in the ground, at its age. */
export function baseOf(plant: Plant, place: Place | undefined, lat: number | null = null, thirst?: number): { days: number; kind: Kind; level: Level } {
  const { days, from, kind, level } = careOf(plant), out = outside(place)
  const there = from === "in" ? days * (out ? 0.7 : 1) : days * SUMMER * (out ? 1 : 1.5)
  const hours = out ? sunAt(place!, lat, summerOf(lat)) : undefined, sun = hours === undefined ? 1 : lasts(hours)
  return { days: (thirst ?? there * POT[plant.pot]) * sun, kind, level }
}
