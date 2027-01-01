// When a pot is too small: because it dries sooner than it used to, or after the years its page gives. The rules: docs/research/year.md.
import { careOf, season } from "./care.ts"
import { JOBS } from "./jobs.ts"
import { sooner } from "./predict.ts"
import type { Answer, Plant } from "./types.ts"
import { waterWay } from "./water.ts"

/** They start again in spring; a pot that dries sooner is worth a look as long as they grow. */
export const SPRING = [3, 5] as const
export const GROWS = [3, 8] as const
/** Years in one pot, where no page says how many. */
const YEARS = 3
/** Days: how long before the years are full it may already be time, how long after it came nobody asks, and how long after someone saw that it still fits. */
const EARLY = 60, SETTLED = 60, QUIET = 150
/** They live a season or two, or are divided: only a pot that dries sooner says something. */
const SHORT = ["herb", "flowers", "bulb"]

export interface Repotting { /** The day since which it is time, or the one when it will be. */ day: number; /** It dries sooner than it used to, its years are over, or nobody knows since when it is there. */ why: "dries" | "time" | "unknown" }
/** `answers`: the latest first; `past`: the speed after each watering. Nothing for what has no pot of its own, lives without soil, or is over by autumn. */
export function repotting(plant: Plant, answers: readonly Answer[], past: number[], lat: number | null, dayOf: (at: number) => number, today: number): Repotting | undefined {
  const { type, who } = careOf(plant), last = (...kinds: Answer["kind"][]) => answers.find((a) => kinds.includes(a.kind)), first = answers.at(-1)
  if (!first || plant.pot === "ground" || plant.pot === "bed" || type?.endsWith("veg") || waterWay(plant, null).how === "air") return
  const moved = last("repotted", "planted"), fits = last("fits"), seen = fits && fits.at > (moved?.at ?? 0) ? dayOf(fits.at) + QUIET : 0
  const small = sooner(past)
  if (small) {
    // since the watering at which it first showed; if someone has looked since then, from the spring after it
    const waters = answers.filter((a) => a.kind === "watered" || a.kind === "all"), from = seen ? season(SPRING, lat, seen, seen) : dayOf((waters[past.length - 1 - small.at] ?? first).at)
    if (!seen || from <= today) return { day: season(GROWS, lat, from, today), why: "dries" }
  }
  if (type && SHORT.includes(type)) return
  if (seen) return { day: season(SPRING, lat, seen, today), why: "time" }
  if (!moved) return { day: season(SPRING, lat, dayOf(first.at) + SETTLED, today), why: "unknown" }
  return { day: season(SPRING, lat, dayOf(moved.at) + Math.round(((who && JOBS[who]?.repot) ?? YEARS) * 365.25) - EARLY, today), why: "time" }
}

const SIZES = ["small", "medium", "large"] as const
/** One size more, never two: around few roots the soil stays wet. */
export const largerPot = (pot: Plant["pot"]): Plant["pot"] => SIZES[Math.min(2, SIZES.indexOf(pot as "small") + 1)]!
export const smallerPot = (pot: Plant["pot"]): Plant["pot"] => SIZES[Math.max(0, SIZES.indexOf(pot as "small") - 1)]!
/** What the answer keeps of the two pots. */
export const potNote = (before: Plant["pot"], after: Plant["pot"]): string => `${before}.${after}`
/** Of a new pot, the one it was in before, if someone said it. */
const BEFORE = /^(small|medium|large|bed|ground)\.(small|medium|large|bed|ground)$/
export const potBefore = (a: Pick<Answer, "kind" | "note">): Plant["pot"] | undefined => (a.kind === "repotted" ? (BEFORE.exec(a.note ?? "")?.[1] as Plant["pot"] | undefined) : undefined)
/** The pot it stood in at that moment. */
export function potThen(plant: Pick<Plant, "pot">, answers: readonly Answer[], at: number): Plant["pot"] {
  let next: Answer | undefined
  for (const a of answers) if (!a.undone && a.at > at && (!next || a.at < next.at) && potBefore(a)) next = a
  return next ? potBefore(next)! : plant.pot
}
