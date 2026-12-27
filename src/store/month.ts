// What there is to do through the year for the plants of the home, and what of it is due now.
import { computed } from "vue"
import { careOf, monthsAt } from "../../shared/care.ts"
import { isoDay } from "../../shared/day.ts"
import { againAfter, type Cut, DUSTY, jobsOf, turnOf, type Way } from "../../shared/jobs.ts"
import type { Answer, Plant } from "../../shared/types.ts"
import { first, inside, listed, said } from "../when.ts"
import { lang, t } from "../words/index.ts"
import { type Done, say } from "./done.ts"
import { answers, home, photosOf, placeOf, plants, sky, when } from "./home.ts"
import { misplaced } from "./light.ts"
import { dryFirst, repotMonths, repotOf } from "./repot.ts"
import { today } from "./today.ts"

/** `day`: since when it is time, or when it will be; `months`: as they are at the home. */
export interface Job { plant: Plant; what: "repot" | "prune" | "grow" | "clean"; day: number; months?: [number, number]; cut?: Cut; way?: Way }
const last = (plant: Plant, kind: Answer["kind"]): Answer | undefined => answers.value.get(plant.id)?.find((a) => a.kind === kind)
const dayOf = (a: Answer | undefined) => a && sky.value.clock.day(a.at)

/** All the jobs of a plant, whenever they are. */
export function jobsFor(plant: Plant): Job[] {
  if (plant.ended) return []
  const { prune = [], grow, wipe } = jobsOf(plant), lat = home.value?.lat ?? null, pot = repotOf(plant), list = answers.value.get(plant.id), place = placeOf(plant)
  const clean = wipe && list && (!place || place.kind === "room") ? dayOf(last(plant, "cleaned") ?? list.at(-1))! + DUSTY : undefined
  return [
    ...(pot ? [{ plant, what: "repot" as const, day: pot.day, months: repotMonths(pot.why) }] : []),
    ...prune.map(([a, b, cut]) => ({ plant, what: "prune" as const, day: turnOf([a, b], lat, dayOf(last(plant, "pruned")), today.value, againAfter(cut, careOf(plant).type)), months: monthsAt([a, b], lat), cut })),
    ...(grow ? [{ plant, what: "grow" as const, day: turnOf([grow[0], grow[1]], lat, undefined, today.value), months: monthsAt([grow[0], grow[1]], lat), way: grow[2] }] : []),
    ...(clean === undefined ? [] : [{ plant, what: "clean" as const, day: clean }]),
  ]
}
export const TITLES = { repot: () => t.month.repot, prune: () => t.month.prune, grow: () => t.month.grow, clean: () => t.clean.title }
/** The first to come, or the one that is due: "Pruning, March – May". */
export function nextJob(plant: Plant): string | undefined {
  const [is] = jobsFor(plant).sort((a, b) => a.day - b.day)
  return is && (is.months ? t.pair(TITLES[is.what](), when.during(is.months)) : TITLES[is.what]())
}

const all = computed(() => plants.value.flatMap(jobsFor))
const now = (what: Job["what"]) => computed(() => all.value.filter((j) => j.what === what && j.day <= today.value))
export const due = { repot: now("repot"), prune: now("prune"), grow: now("grow"), clean: now("clean") }

export const pruned = (plant: Plant): Done => { const [is, back] = say(plant.id, "pruned"); return { key: `prune ${plant.id}`, icon: "cut", text: t.month.prune, is: [is], back: [back] } }
/** All of them in one tap, at one moment. */
export function cleaned(of: readonly Plant[]): Done {
  const at = Date.now(), all = of.map((p) => say(p.id, "cleaned", undefined, at))
  return { key: "clean", icon: "leaf", text: t.clean.title, is: all.map(([is]) => is), back: all.map(([, back]) => back) }
}
const gloves = (plant: Plant): string[] => (jobsOf(plant).gloves ? [t.gloves] : [])
export const cutHow = (plant: Plant, cut: Cut): string => said(t.cuts[cut], ...gloves(plant))
export const growHow = (plant: Plant, way: Way): string => said(t.grows[way], ...(dryFirst(plant) && (way === "stem" || way === "leaf") ? [t.grows.dry] : []), ...gloves(plant))

export const names = (of: readonly { plant: Plant }[]): string => listed(lang, [...new Set(of.map((x) => x.plant.name))], t.count.more)
/** What is to do now, in few words: "Repotting, pruning". */
export const summary = computed(() => {
  const what = (["repot", "prune", "clean"] as const).filter((k) => due[k].value.length).map((k) => TITLES[k]())
  if (misplaced.value.length) what.push(t.spots.group)
  if (!what.length && unseen.value.length) what.push(t.month.photos)
  return what.length ? what.reduce((a, b) => t.pair(a, inside(lang, b))) : t.month.nothing
})
/** Those without a photo since the month began: one a month shows how they grow. */
export const unseen = computed(() => { const { clock } = sky.value, month = isoDay(today.value).slice(0, 7); return plants.value.filter((p) => { const last = photosOf(p.id)[0]; return !last || isoDay(clock.day(last.at)).slice(0, 7) !== month }) })
/** For how many days something new stands on Today. */
const NEWS = 10
/** "Repotting: Calathea. Pruning: Rose and Hydrangea." */
export const news = computed(() => {
  const fresh = (["repot", "prune", "clean"] as const).map((k) => [TITLES[k](), due[k].value.filter((j) => today.value - j.day < NEWS)] as const).filter(([, of]) => of.length)
  return said(...fresh.map(([title, of]) => t.feedFor(title, names(of))))
})
/** "December". */
export const monthName = computed(() => { const m = Number(isoDay(today.value).slice(5, 7)); return first(when.during([m, m])) })
