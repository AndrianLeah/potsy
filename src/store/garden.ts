// The crops of the home: how far each one is, what to do with it today, and what can be sown.
import { computed } from "vue"
import { outside, shelterOf } from "../../shared/base.ts"
import { clashes, type Crop, cropOf, CROPS, outFrom, paceOf, type Stage, stageOf, took, type Window, windows } from "../../shared/crops.ts"
import { COMMON, type Species } from "../../shared/common.ts"
import type { Change, Place, Plant } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import { nameOf } from "./catalogue.ts"
import { answers, freeName, home, past, placeOf, places, plants, sky, when } from "./home.ts"
import { night, today } from "./today.ts"

const NOWHERE = { lat: null, frost_last: null, frost_late: null, frost_first: null }
const open = (crop: Crop): Window[] => windows(crop, home.value ?? NOWHERE, today.value)

/** How long each crop takes here, learnt from those that were picked. */
const paces = computed(() => {
  const by = new Map<string, number[]>()
  for (const p of [...[...past.value].reverse(), ...plants.value]) {
    const share = p.species ? took(p, answers.value.get(p.id) ?? [], placeOf(p), sky.value) : undefined
    if (share !== undefined) by.set(p.species!, [...(by.get(p.species!) ?? []), share])
  }
  return new Map([...by].map(([species, shares]) => [species, paceOf(shares)]))
})
/** How far each crop is; those of which nobody wrote when they began are not here. */
export const stages = computed(() => {
  const out = new Map<string, Stage>()
  for (const p of plants.value) {
    const stage = cropOf(p) && stageOf(p, answers.value.get(p.id) ?? [], placeOf(p), sky.value, today.value, paces.value.get(p.species!))
    if (stage) out.set(p.id, stage)
  }
  return out
})
/** Whether it is shown as a crop: a pot of basil in the kitchen is only a plant, unless someone wrote when it was sown. */
export const isCrop = (p: Plant): boolean => cropOf(p) !== undefined && (stages.value.has(p.id) || (outside(placeOf(p)) && (p.pot === "ground" || p.pot === "bed" || (p.type?.endsWith("veg") ?? false))))
/** From which day on what is in the seedbed can go to its place. */
const outDay = (p: Plant, sown: number): number => outFrom(cropOf(p)!, home.value ?? NOWHERE, sown)

/** "in flower: now it drinks more", "to be picked in 2 weeks". */
export function stageText(p: Plant): string | undefined {
  const is = stages.value.get(p.id)
  if (!is) return
  if (is.step === "bed") { const from = outDay(p, is.sown!); return from > today.value ? t.moveOutFrom(when.date(from)) : t.stages.bed }
  if (is.last !== undefined) return t.pickedWhen(when.ago(sky.value.clock.start(is.last), sky.value.clock.start(today.value)))
  return is.step !== "ready" && is.ripe! - today.value <= 21 ? t.harvestIn(when.within(is.ripe!, today.value)) : t.stages[is.step]
}

/** When it was over: "2 days ago", then "October 2025". */
export const overText = (p: Plant): string => t.pair(t.over, Date.now() - p.ended! < 14 * 86_400_000 ? when.ago(p.ended!) : when.monthYear(sky.value.clock.day(p.ended!)))

/** Something to do with a crop. `since`: the day from which it can be done. */
export interface Task { plant: Plant; what: "out" | "pick"; since: number; /** A night to come that is too cold for it. */ cold?: number }
export const tasks = computed(() => plants.value.flatMap((plant): Task[] => {
  const is = stages.value.get(plant.id)
  if (is?.step === "bed") {
    const from = outDay(plant, is.sown!), low = (day: number) => sky.value.at(day)?.tmin ?? Infinity
    if (from > today.value) return []
    // it can go out since the last night that was too cold for it; with one still to come it waits
    const last = Array.from({ length: today.value + 7 - from }, (_, i) => from + i).findLast((day) => low(day) < shelterOf(plant))
    const cold = Math.min(...Array.from({ length: today.value + 7 - night.value }, (_, i) => low(night.value + i)))
    return [{ plant, what: "out", since: Math.max(from, last ?? from), ...(cold < shelterOf(plant) && { cold }) }]
  }
  return is?.step === "ready" && !is.picked && is.ripe !== undefined ? [{ plant, what: "pick", since: is.ripe }] : []
}))
/** For how many days something new stands on Today. */
const NEWS = 10
/** One row for each place where something can be done since a few days ago. */
export const news = computed(() => places.value.flatMap((place) => {
  const here = tasks.value.filter((k) => k.cold === undefined && today.value - k.since < NEWS && placeOf(k.plant)?.id === place.id), of = (what: Task["what"]) => here.filter((k) => k.what === what).map((k) => k.plant)
  return here.length ? [{ place, out: of("out"), pick: of("pick") }] : []
}))

/** What can be sown or planted: from now until a day, or from a day soon. */
export interface Sowing { species: string; name: string; crop: Crop; how: Window["how"]; from: number; to: number; now: boolean }
const SOON = 30
export const sowings = computed(() => {
  const all = Object.entries(CROPS).flatMap(([species, crop]): Sowing[] => {
    const w = open(crop).find((w) => w.from - today.value <= SOON)
    return w ? [{ species, name: nameOf(species), crop, ...w, now: w.from <= today.value }] : []
  }).sort((a, b) => a.name.localeCompare(b.name))
  return { now: all.filter((s) => s.now), soon: all.filter((s) => !s.now).sort((a, b) => a.from - b.from) }
})
/** How it begins, in words. */
export const wayOf = (s: Sowing): string => (s.how === "bed" ? t.ways.bed : s.crop.start === "bed" ? t.ways.plant : t.ways[s.crop.start])
export const windowText = (s: Sowing): string => t.pair(wayOf(s), s.now ? t.until(when.date(s.to)) : t.from(when.date(s.from)))

/** Those that are over; `""`: those whose place is no more, or that never had one. */
export const pastIn = (place: string): Plant[] => past.value.filter((p) => (placeOf(p)?.id ?? "") === place)
/** What grew here in the last year and can be sown again now, and does not grow already. */
export function again(place: string): Sowing[] {
  const year = Date.now() - 400 * 86_400_000, before = new Set(pastIn(place).filter((p) => p.ended! > year).map((p) => p.species)), there = new Set(plants.value.map((p) => p.species))
  return sowings.value.now.filter((s) => before.has(s.species) && !there.has(s.species))
}
/** What grew in the ground of this garden too short a time ago for this crop, or for any of its family. */
export const clash = (crop: Crop, place: Place): Plant[] => (place.kind === "garden" ? clashes(crop, pastIn(place.id), Date.now()) : [])
export const resting = (place: Place): Plant[] => (place.kind === "garden" ? pastIn(place.id).filter((p) => { const crop = cropOf(p); return crop && clash(crop, place).includes(p) }) : [])

export const outdoors = computed(() => places.value.filter(outside))
/** What a crop stands in when it is in its place. */
export const potIn = (place: Place): Plant["pot"] => (place.kind === "garden" ? "ground" : "large")
/** A new crop, sown or planted today: the change that adds it, and its id. */
export function begin(s: Pick<Sowing, "species" | "crop" | "how">, kind: "sown" | "planted", place: Place, amount: string): { id: string; changes: Change[] } {
  const id = crypto.randomUUID(), bed = kind === "sown" && s.crop.start === "bed" && s.how === "bed"
  return { id, changes: [
    { table: "plant", id, add: true, set: { name: freeName(nameOf(s.species), plants.value.map((p) => p.name)), type: COMMON[s.species as Species].type, species: s.species, place: place.id, pot: bed ? "small" : potIn(place), ...(amount && { amount }) } },
    { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: id, kind, at: Date.now() } },
  ] }
}
/** The day on which something was done with it, or that nobody knows: what was written before is taken back. */
export function dated(p: Plant, kind: "sown" | "planted", day: number | undefined): Change[] {
  const old = (answers.value.get(p.id) ?? []).filter((a) => a.kind === kind).map((a): Change => ({ table: "answer", id: a.id, set: { undone: 1 } }))
  // noon there, unless that is still to come
  return day === undefined ? old : [...old, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: p.id, kind, at: Math.min(Date.now(), sky.value.clock.start(day) + 12 * 3_600_000) } }]
}
