// Which places of the home suit a plant, by the light it wants, and where it would be better.
import { computed } from "vue"
import { outside } from "../../shared/base.ts"
import { careOf } from "../../shared/care.ts"
import type { Light } from "../../shared/common.ts"
import { isoDay } from "../../shared/day.ts"
import { type Fit, fit, mayStand, nearest, shineOf } from "../../shared/light.ts"
import { summerOf } from "../../shared/sun.ts"
import type { Near, Place, Plant } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import type { Done } from "./done.ts"
import { home, placeOf, places, plants, sky } from "./home.ts"
import { night, today } from "./today.ts"

export interface Spot { place: Place; /** In a room, how far from its window. */ near?: Near; /** Nothing: nobody has written how much light there is. */ fit?: Fit; /** Only as long as the nights are warm. */ warm?: true; here?: true }
/** What stands in a pot can be moved; of the others only the light is told. */
export const movable = (p: Plant): boolean => !p.ended && p.pot !== "ground" && p.pot !== "bed"
/** It stands in a room. */
export const indoors = (p: Plant): boolean => placeOf(p)?.kind === "room"
/** The coldest night of the week to come. */
const cold = computed(() => { const all = Array.from({ length: 7 }, (_, i) => sky.value.at(night.value + i)?.tmin).filter((n) => n !== undefined); return all.length ? Math.min(...all) : undefined })

/** How its light suits a plant on that day. */
function fitOf(light: Light, place: Place, day: number, near?: Near | null): { fit?: Fit } {
  const shine = shineOf(place, home.value?.lat ?? null, day, near ?? undefined)
  return shine ? { fit: fit(light, shine) } : {}
}
/** The places where it may stand, the best first; those of which nobody knows the light at the end. Of a room it is told how far from the window, also of the one it is in when somewhere else in it would be better. */
export function spotsOf(plant: Plant): Spot[] {
  const { light } = careOf(plant), lat = home.value?.lat ?? null, at = placeOf(plant)
  if (!light) return []
  return places.value.flatMap((place): Spot[] => {
    const here = place.id === at?.id, may = mayStand(plant, place, lat, Number(isoDay(today.value).slice(5, 7)), cold.value, indoors(plant)), warm = may === "warm" && { warm: true as const }
    const best = place.kind === "room" ? nearest(light, place, lat, today.value) : undefined
    if (!here) return may ? [best ? { place, ...best } : { place, ...fitOf(light, place, today.value), ...warm }] : []
    const now: Spot = { place, ...fitOf(light, place, today.value, plant.near), ...(place.kind === "room" && plant.near && { near: plant.near }), ...warm, here: true }
    return best && movable(plant) && best.fit.score > (now.fit?.score ?? 0) ? [{ place, ...best }, now] : [now]
  }).sort((a, b) => (b.fit?.score ?? -1) - (a.fit?.score ?? -1) || Number(b.place.id === at?.id) - Number(a.place.id === at?.id))
}
/** One of them is outside, and it is not used to the sun: it stands in a room, or nobody said where. */
export const slowly = (plant: Plant, spots: readonly Spot[]): boolean => (indoors(plant) || !placeOf(plant)) && spots.some((s) => outside(s.place))
export interface Unhappy { plant: Plant; light: Light; much: boolean; /** Where it would be well. */ better?: Spot }
/** Where it stands there is clearly too little light for it today, and not only because it is winter, or too much. */
export function unhappy(plant: Plant): Unhappy | undefined {
  const { light } = careOf(plant), place = placeOf(plant)
  if (!light || !place || !movable(plant)) return
  const [is, summer] = [today.value, summerOf(home.value?.lat ?? null)].map((day) => fitOf(light, place, day, plant.near).fit)
  if (!is || is.score || (!is.much && summer?.score)) return
  const better = spotsOf(plant).find((s) => !s.here && (s.fit?.score ?? 0) >= 2)
  return { plant, light, much: !!is.much, ...(better && { better }) }
}
export const allUnhappy = computed(() => plants.value.flatMap((p) => unhappy(p) ?? []))
/** Those that a place of the home would suit better. */
export const misplaced = computed(() => allUnhappy.value.filter((u) => u.better))

/** "Living room, at the window". */
export const called = (s: Spot): string => (s.near ? t.pair(s.place.name, t.near[s.near]) : s.place.name)
/** "Too little light", "Good, only while nights are warm, it's here now". The best is the first of the list, if it is good. */
export function verdict(s: Spot, first: boolean): string {
  const is = s.fit === undefined ? t.spots.unknown : !s.fit.score ? (s.fit.much ? t.causes.sun[0] : t.causes.light[0])! : s.fit.score === 1 ? t.spots.fair : first ? t.spots.best : t.spots.good
  return [...(s.near ? [t.near[s.near]] : []), ...(s.warm && outside(s.place) ? [t.spots.warm] : []), ...(s.here ? [t.spots.here] : [])].reduce(t.pair, is)
}
export function movedTo(plant: Plant, spot: Spot): Done {
  const set = (place: string | null, near: Near | null) => [{ table: "plant" as const, id: plant.id, set: { place, near } }]
  return { key: `place ${plant.id}`, icon: spot.place.kind, text: t.pair(t.spots.moved, called(spot)), is: set(spot.place.id, spot.near ?? null), back: set(plant.place, plant.near ?? null) }
}
