// What a plant is fed with, how often, and when it is time. Where the values come from: catalogue/sources.tsv; the rules: docs/research/ways.md.
import { careOf, monthsAt } from "./care.ts"
import type { Food, Often } from "./common.ts"
import { dayNumber, isoDay } from "./day.ts"
import { cases, FORGET } from "./trouble.ts"
import type { Answer, Plant } from "./types.ts"
import { carnivore } from "./water.ts"

export interface Feeding { food: Food; often: Often; months: readonly [number, number]; /** Nobody has written it for this plant: the rule for pots. */ general?: true }
/** The kinds of answer that say when it is time to feed. */
export const FEEDS = ["fed", "repotted", "planted", "sown", "trouble", "better", "same"] as const satisfies readonly Answer["kind"][]
/** Hunger is the one trouble that the feed heals. */
export const meant = (a: Pick<Answer, "kind" | "note">): Answer["kind"] | "hungry" => (a.kind === "trouble" && a.note?.endsWith(".feed") ? "hungry" : a.kind)
/** The moment of the latest answer of each kind, and of the first of all. */
export type Last = Partial<Record<Answer["kind"] | "hungry", number>> & { first?: number }
/** Of all the answers about a plant, or of the latest of each kind and note. As long as one trouble is open it is unwell, however another one went. */
export function lastOf(list: readonly Pick<Answer, "id" | "kind" | "note" | "at" | "undone">[]): Last {
  const out: Last = {}
  // what was seen to for the hail or the wind was not brought in from the cold
  for (const a of list) { if (a.kind === "seen" && a.note) continue; const kind = meant(a); out[kind] = Math.max(out[kind] ?? 0, a.at); out.first = Math.min(out.first ?? a.at, a.at) }
  const ill = cases(list).filter((c) => c.cause !== "feed")
  return ill.length ? { ...out, trouble: Math.max(...ill.map((c) => c.at)), better: undefined, hungry: undefined } : out
}

/** "Once a month in summer keeps most of them healthy": for plants of which nobody has written more. */
const GENERAL: Feeding = { food: "green", often: 30, months: [6, 8], general: true }
const IN_POTS = ["tropical", "climber", "palm", "flowers", "shrub"]

/** undefined: nobody has written it. "ground": it finds nearly everything by itself. */
export function feedingOf(plant: Pick<Plant, "type" | "species" | "wild" | "pot">): Feeding | "little" | "ground" | undefined {
  const { feed, food, often, type } = careOf(plant)
  if (feed === "little" || carnivore(plant.species)) return "little"
  if (!feed && (!type || !IN_POTS.includes(type) || plant.species?.startsWith("Tillandsia"))) return
  if (plant.pot === "ground" || plant.pot === "bed") return "ground"
  // once a year is in its spring: what is given before the cold only makes shoots that freeze
  return !feed ? { ...GENERAL, ...(type === "flowers" && { food }) } : { food, often, months: often === 365 && feed[1] > feed[0] + 3 ? [feed[0], feed[0] + 3] : feed }
}

/** New soil has food for five or six weeks. A plant that has just come is left alone as long: nobody knows when it was fed. */
const FRESH = 42
/** Once a year: in the next season, whatever day it was in this one. */
const NEXT_YEAR = 270
/** That day, or the first one after it in the months in which it is fed. */
function inSeason(is: Feeding, lat: number | null, from: number): number {
  const [a, b] = monthsAt(is.months, lat), [year, month] = isoDay(from).split("-").map(Number) as [number, number]
  if (a <= b ? month >= a && month <= b : month >= a || month <= b) return from
  return dayNumber(`${month < a ? year : year + 1}-${String(a).padStart(2, "0")}-01`)
}
/** From which day a hungry plant gets its feed: while it rests it uses none. */
export const feedFrom = (plant: Plant, lat: number | null, from: number): number => { const is = feedingOf(plant); return typeof is === "object" ? inSeason(is, lat, from) : from }
/** The day from which to feed it, today at the earliest. None for what needs little, and while it is unwell. */
export function feedDay(plant: Plant, last: Last, lat: number | null, dayOf: (at: number) => number, today: number): number | undefined {
  const is = feedingOf(plant)
  if (typeof is !== "object") return
  const unwell = Math.max(last.trouble ?? 0, last.same ?? 0)
  if (unwell > Math.max(last.better ?? 0, last.hungry ?? 0) && today - dayOf(unwell) < FORGET) return
  const soil = Math.max(last.repotted ?? 0, last.planted ?? 0, last.sown ?? 0, last.fed ? 0 : last.first ?? 0)
  const from = Math.max(today, soil ? dayOf(soil) + FRESH : last.fed ? 0 : today + FRESH, last.fed ? dayOf(last.fed) + (is.often === 365 ? NEXT_YEAR : is.often) : 0)
  return inSeason(is, lat, from)
}
