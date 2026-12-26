// What is due today and why, worked out on this phone from the answers and the weather: it needs no network.
import { computed } from "vue"
import { outside } from "../../shared/base.ts"
import { asksOf, dueDay, likely, replay, type Soil } from "../../shared/pot.ts"
import { placeOf as leaning, speed } from "../../shared/predict.ts"
import { cold, HOT, night as nightAt, type Sky } from "../../shared/sky.ts"
import type { Answer, Change, Place, Plant } from "../../shared/types.ts"
import { answers, home, now, placeOf, places, plants, sky } from "./home.ts"
import { seen } from "./house.ts"

/** The day at home. */
export const today = computed(() => sky.value.clock.day(now.value))

export interface Look {
  plant: Plant
  place: Place | undefined
  soil: Soil
  /** The day to check it: today, or one to come. */
  due: number
  /** On today's list, and how likely it was to be dry before anyone answered. */
  listed: boolean
  chance: number
  /** Today's answer, if there is one. */
  said?: Answer
}

/** What each pot was last worked out from: a tap on one plant must not work out the others again. */
const known = new Map<string, { from: readonly unknown[]; is: unknown }>()
function once<T>(key: string, from: readonly unknown[], work: () => T): T {
  const old = known.get(key)
  if (old && old.from.length === from.length && old.from.every((v, i) => v === from[i])) return old.is as T
  const is = work()
  known.set(key, { from, is })
  return is
}
const soilOf = (key: string, list: readonly Answer[], plant: Plant, place: Place | undefined, near: number): Soil =>
  once(`${key} ${plant.id}`, [sky.value, near, place, plant.type, plant.species, plant.wild, plant.pot, ...list], () => replay(list, plant, place, sky.value, near))

/** Fewer waterings than these, and the pots around it still have something to teach. */
const NEW = 4
const alone = computed(() => new Map(plants.value.map((p) => [p.id, soilOf("alone", answers.value.get(p.id) ?? [], p, placeOf(p), 0)])))
/** How much faster (below zero) or slower the pots of a place dry than expected, by what their answers have shown. */
export function leaningOf(place: string | undefined, but = ""): number {
  if (!place) return 0
  const pots = plants.value.flatMap((p) => { const s = p.id !== but && placeOf(p)?.id === place ? alone.value.get(p.id) : undefined; return s?.learnt ? [speed(s.belief)] : [] })
  // in steps, so that one more answer somewhere does not move every other plant
  return Math.round(leaning(pots) * 20) / 20
}

export const looks = computed(() => {
  const s = sky.value, day = today.value, dawn = s.clock.start(day), out = new Map<string, Look>()
  for (const plant of plants.value) {
    const place = placeOf(plant), list = answers.value.get(plant.id) ?? [], near = alone.value.get(plant.id)!.learnt < NEW ? leaningOf(place?.id, plant.id) : 0
    const soil = near ? soilOf("near", list, plant, place, near) : alone.value.get(plant.id)!
    // as it was this morning: what someone answers does not move the row, nor take it away
    const before = list.filter((a) => a.at < dawn), morning = before.length === list.length ? soil : soilOf("before", before, plant, place, near)
    out.set(plant.id, once(`look ${plant.id}`, [s, day, plant, place, soil, morning, ...list], () => ({
      plant, place, soil, due: dueDay(soil, soil.spot, s, day), listed: dueDay(morning, soil.spot, s, day) <= day, chance: likely(morning, soil.spot, s, day),
      said: list.find((a) => a.at >= dawn && (a.kind === "watered" || a.kind === "all" || a.kind === "moist")),
    })))
  }
  return out
})

/** From here on it is called likely to be dry, below only perhaps. */
export const LIKELY = 0.8
export interface Listed { place: Place | undefined; looks: Look[]; left: Look[] }
/** Today's list, place by place. Its order does not change when a plant is answered. */
export const list = computed((): Listed[] => {
  const all = [...looks.value.values()].filter((l) => l.listed)
  return [...places.value, undefined].map((place) => {
    const here = all.filter((l) => l.place === place).sort((a, b) => Number(b.chance >= LIKELY) - Number(a.chance >= LIKELY))
    return { place, looks: here, left: here.filter((l) => !l.said) }
  }).filter((g) => g.looks.length)
})
export const total = computed(() => list.value.reduce((n, g) => n + g.looks.length, 0))
export const left = computed(() => list.value.reduce((n, g) => n + g.left.length, 0))
/** The next days that have something to check, without what is on today's list. */
export const soon = computed(() => {
  const days = new Map<number, Look[]>()
  for (const l of looks.value.values()) if (!l.listed && l.due > today.value) days.set(l.due, [...(days.get(l.due) ?? []), l])
  return [...days].sort(([a], [b]) => a - b).map(([day, looks]) => ({ day, looks }))
})

/** The plants that the rain of that day lets wait: without it they would be due by then. */
export function spared(day: number): Plant[] {
  const s = sky.value, rain = s.at(day)?.rain ?? 0
  if (rain < 3) return []
  const dry: Sky = { ...s, at: (d) => { const w = s.at(d); return d === day && w ? { ...w, rain: 0 } : w } }
  return [...looks.value.values()].filter((l) => !l.said && l.due > day && l.place?.rain === 1 && outside(l.place) && dueDay(l.soil, l.soil.spot, dry, today.value) <= day).map((l) => l.plant)
}

/** The night to come, or the one that is still going on. */
export const night = computed(() => nightAt(sky.value, now.value))
/** The night for which someone last brought each plant in. */
const minded = computed(() => {
  const out = new Map<string, number>()
  for (const [plant, list] of answers.value) { const last = list.find((a) => a.kind === "seen"); if (last) out.set(plant, nightAt(sky.value, last.at)) }
  return out
})
export const inCold = computed(() => cold(plants.value, new Map(places.value.map((p) => [p.id, p])), minded.value, sky.value, night.value))
/** Tomorrow's heat, if it is worth a line. */
export const heat = computed(() => { const w = sky.value.at(today.value + 1); return w && w.tmax >= HOT && plants.value.some((p) => outside(placeOf(p))) ? w.tmax : undefined })

/** What the server has been told about: once for each state of a pot, so that two versions of the app cannot answer each other for ever. */
const told = new WeakSet<Soil>(), same = (a: number | null | undefined, b: number | null) => (typeof a === "number" && b !== null ? Math.abs(a - b) <= 0.05 : (a ?? null) === b)
/** When to ask about each plant, for those where the server does not have it right: it decides whether a reminder leaves. */
export function newAsks(): Change[] {
  if (!seen.rev || !home.value) return []
  return [...looks.value.values()].flatMap(({ plant, soil }): Change[] => {
    // never answered: it is due, and the server sees that by itself
    if (!soil.last || told.has(soil)) return []
    const is = asksOf(soil)
    if (same(plant.ask, is.ask) && same(plant.still, is.still)) return []
    told.add(soil)
    return [{ table: "plant", id: plant.id, set: { ...is } }]
  })
}
