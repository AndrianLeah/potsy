// Which places of the home suit a plant, by the light it wants, and where it would be better.
import { computed } from "vue"
import { outside } from "../../shared/base.ts"
import { careOf } from "../../shared/care.ts"
import type { Light } from "../../shared/common.ts"
import { isoDay } from "../../shared/day.ts"
import { type Fit, fit, mayStand, shineOf } from "../../shared/light.ts"
import type { Place, Plant } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import type { Done } from "./done.ts"
import { home, placeOf, places, plants, sky } from "./home.ts"
import { night, today } from "./today.ts"

export interface Spot { place: Place; /** Nothing: nobody has written how much light there is. */ fit?: Fit; /** Only as long as the nights are warm. */ warm?: true; here?: true }
/** What stands in a pot can be moved; of the others only the light is told. */
export const movable = (p: Plant): boolean => !p.ended && p.pot !== "ground" && p.pot !== "bed"
/** It stands in a room. */
export const indoors = (p: Plant): boolean => placeOf(p)?.kind === "room"
/** The coldest night of the week to come. */
const cold = computed(() => { const all = Array.from({ length: 7 }, (_, i) => sky.value.at(night.value + i)?.tmin).filter((n) => n !== undefined); return all.length ? Math.min(...all) : undefined })

/** The places where it may stand, the best first; those of which nobody knows the light at the end. */
export function spotsOf(plant: Plant): Spot[] {
  const { light } = careOf(plant), lat = home.value?.lat ?? null, at = placeOf(plant)
  if (!light) return []
  return places.value.flatMap((place): Spot[] => {
    const here = place.id === at?.id, may = mayStand(plant, place, lat, Number(isoDay(today.value).slice(5, 7)), cold.value, indoors(plant)), shine = shineOf(place, lat)
    return here || may ? [{ place, ...(shine && { fit: fit(light, shine) }), ...(may === "warm" && { warm: true }), ...(here && { here: true }) }] : []
  }).sort((a, b) => (b.fit?.score ?? -1) - (a.fit?.score ?? -1))
}
/** One of them is outside, and it is not used to the sun: it stands in a room, or nobody said where. */
export const slowly = (plant: Plant, spots: readonly Spot[]): boolean => (indoors(plant) || !placeOf(plant)) && spots.some((s) => outside(s.place))
export interface Unhappy { plant: Plant; light: Light; much: boolean; /** A place where it would be well. */ better?: Place }
/** Where it stands there is clearly too little light for it, or too much. */
export function unhappy(plant: Plant): Unhappy | undefined {
  const { light } = careOf(plant), place = placeOf(plant), shine = place && shineOf(place, home.value?.lat ?? null)
  if (!light || !shine || !movable(plant)) return
  const is = fit(light, shine)
  if (is.score) return
  const better = spotsOf(plant).find((s) => !s.here && (s.fit?.score ?? 0) >= 2)
  return { plant, light, much: !!is.much, ...(better && { better: better.place }) }
}
export const allUnhappy = computed(() => plants.value.flatMap((p) => unhappy(p) ?? []))
/** Those that a place of the home would suit better. */
export const misplaced = computed(() => allUnhappy.value.filter((u) => u.better))

/** "Too little light", "Good, only while nights are warm, it's here now". The best is the first of the list, if it is good. */
export function verdict(s: Spot, first: boolean): string {
  const is = s.fit === undefined ? t.spots.unknown : !s.fit.score ? (s.fit.much ? t.causes.sun[0] : t.causes.light[0])! : s.fit.score === 1 ? t.spots.fair : first ? t.spots.best : t.spots.good
  return [...(s.warm && outside(s.place) ? [t.spots.warm] : []), ...(s.here ? [t.spots.here] : [])].reduce(t.pair, is)
}
export function movedTo(plant: Plant, place: Place): Done {
  const set = (id: string | null) => [{ table: "plant" as const, id: plant.id, set: { place: id } }]
  return { key: `place ${plant.id}`, icon: place.kind, text: t.pair(t.spots.moved, place.name), is: set(place.id), back: set(plant.place) }
}
