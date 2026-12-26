// Holidays: who will be thirsty before everyone is back, what to write to whoever comes by, and what to believe afterwards.
import { computed } from "vue"
import { visits } from "../../shared/away.ts"
import { outside } from "../../shared/base.ts"
import { dayNumber, isoDay } from "../../shared/day.ts"
import { asksOf, baseThen, PLANNED } from "../../shared/pot.ts"
import type { Change, Plant } from "../../shared/types.ts"
import { first } from "../when.ts"
import { t } from "../words/index.ts"
import { answers, home, placeOf, plants, sky, when } from "./home.ts"
import { type Look, looks, today } from "./today.ts"

/** For how long after the return Today asks what happened. */
const ASKS = 14
const dayOr = (iso: string | null | undefined) => (iso ? dayNumber(iso) : undefined)
/** The days as they were written: they leave on the first and are back on the second. What is long over is forgotten. */
export const dates = computed(() => {
  const from = dayOr(home.value?.away_from), to = dayOr(home.value?.away_to)
  return (to ?? from ?? Infinity) + ASKS < today.value ? {} : { from, to }
})
export const trip = computed(() => { const { from, to } = dates.value; return from !== undefined && to !== undefined && from < to ? { from, to } : undefined })
/** Where the holiday stands: still to come, the evening before, away, or back. */
export const phase = computed(() => {
  const is = trip.value, day = today.value
  return !is ? undefined : day >= is.to ? "back" : day >= is.from ? "away" : day === is.from - 1 ? "eve" : "ahead"
})
const plan = computed(() => {
  const is = trip.value, leave = is && sky.value.clock.start(is.from)
  // a crop as old as it is when they leave
  const ask = ({ plant, soil }: Look) => asksOf({ ...soil, base: baseThen(plant, answers.value.get(plant.id) ?? [], placeOf(plant), sky.value, leave!) }).ask!
  return is ? visits([...looks.value.values()].map((l) => ({ id: l.plant.id, ask: ask(l), spot: l.soil.spot })), is.from, is.to, sky.value) : { days: [], of: new Map<string, number[]>() }
})
export interface Thirsty { plant: Plant; days: number[]; /** Rain may spare the visit. */ rain: boolean }
/** Whether it was already here on that day: of one that came later nobody can have watered it. */
const here = (plant: string, day: number) => (answers.value.get(plant) ?? []).some((a) => sky.value.clock.day(a.at) <= day)
/** Those that do not last, and the days still to come on which they want water. */
export const thirsty = computed(() => plants.value.flatMap((plant): Thirsty[] => {
  const days = plan.value.of.get(plant.id)?.filter((d) => (phase.value === "back" ? here(plant.id, d) : d >= today.value)), place = placeOf(plant)
  return days?.length ? [{ plant, days, rain: place?.rain === 1 && outside(place) }] : []
}))
/** Whether to ask, now that they are back, if someone came by. */
export const asks = computed(() => phase.value === "back" && thirsty.value.length > 0)

/** For whoever comes by: day by day, with the place of each. */
export function letter(): string {
  const days = [...new Set(thirsty.value.flatMap((p) => p.days))].sort((a, b) => a - b)
  const line = ({ plant, rain }: Thirsty) => { const place = placeOf(plant)?.name, name = place ? `${plant.name} (${place})` : plant.name; return `• ${rain ? t.pair(name, t.ifDry) : name}` }
  return [t.listTitle, ...days.map((d) => [first(when.long(d)), ...thirsty.value.filter((p) => p.days.includes(d)).map(line)].join("\n"))].join("\n\n")
}

export const save = (from: number | undefined, to: number | undefined): Change => ({ table: "home", id: "home", set: { away_from: from === undefined ? null : isoDay(from), away_to: to === undefined ? null : isoDay(to) } })
/** They are back. If someone watered: as planned, but for the plants that have their own answers from those days. */
export function back(watered: boolean): Change[] {
  const { from, to } = trip.value!, begins = sky.value.clock.start(from), ends = sky.value.clock.start(to)
  const told = ({ id }: Plant) => (answers.value.get(id) ?? []).some((a) => a.at >= begins && a.at < ends && (a.kind === "watered" || a.kind === "all"))
  const came = watered ? thirsty.value.filter((p) => !told(p.plant)).flatMap((p) => p.days.map((d): Change => ({ table: "answer", id: crypto.randomUUID(), add: true, set: { plant: p.plant.id, kind: "all", note: PLANNED, at: sky.value.clock.start(d) + 18 * 3_600_000 } }))) : []
  return [...came, save(undefined, undefined)]
}
