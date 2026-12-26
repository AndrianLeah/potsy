// One pot, as its answers tell it. Everything is worked out again from the answers each time, so every phone gets the same.
import { baseOf } from "./base.ts"
import type { Kind } from "./care.ts"
import { caution, chance, type Belief, type Level, repot, speed, start, water, when } from "./predict.ts"
import { type Sky, type Wear, wear } from "./sky.ts"
import type { Answer, Place, Plant } from "./types.ts"

/** Two people who water the same plant on the same day: that teaches once. */
const SAME = 12 * 3_600_000
/** Older waterings no longer weigh anything. */
const BACK = 40
/** This many times the usual, and nobody was writing it down: nothing to learn from. */
const PAUSE = 9
/** A pot that was never seen dry, only moist: this part of its usual time until the next look. */
const AGAIN = 0.35

export interface Soil {
  /** Typical days to dry, by the common base. */
  base: number
  kind: Kind
  level: Level
  belief: Belief
  /** The watering the days are counted from, if one is known. */
  since: number | null
  /** The pot at the last answer, if there was one. */
  last: Wear | null
  /** Waterings it learnt from, and the speed after each. */
  learnt: number
  past: number[]
}

/** `near`: what the other pots of the same place have taught. */
export function replay(answers: readonly Answer[], plant: Plant, place: Place | undefined, sky: Sky, near = 0): Soil {
  const { days: base, kind, level } = baseOf(plant, place)
  const all = answers.filter((a) => !a.undone && (a.kind === "watered" || a.kind === "all" || a.kind === "moist" || a.kind === "repotted")).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
  let from = all.length
  for (let n = 0; from > 0 && n <= BACK; from--) if (all[from - 1]!.kind === "watered" || all[from - 1]!.kind === "all") n++
  let belief = start(level, near), since: number | null = null, last: Wear | null = null, learnt = 0, past: number[] = []
  for (const a of all.slice(from)) {
    if (a.kind === "repotted") { belief = repot(belief); past = []; continue }
    const now: Wear = last ? wear(last, a.at, place, sky) : { at: a.at, x: 0, lo: 0 }
    if (a.kind === "moist") { last = since === null ? { at: a.at, x: 0, lo: 0 } : { ...now, lo: now.x }; continue }
    if (since !== null && a.at - since >= SAME && now.x > 0 && now.x < base * PAUSE) { belief = water(belief, base, now.x, now.lo, a.kind === "all"); learnt++; past.push(speed(belief).m) }
    since = a.at; last = { at: a.at, x: 0, lo: 0 }
  }
  return { base, kind, level, belief, since, last, learnt, past }
}

/** Typical days at which to ask: after the last watering, or after the last "still moist" when none is known. */
export function askOf(s: Soil, lo = s.last?.lo ?? 0): number {
  if (!s.last) return 0
  return s.since === null ? s.base * AGAIN : when(s.belief, s.base, caution(s.belief, s.kind), lo)
}

/** What the server needs to count by itself: when to ask after water or a rain that fills the pot, and, if the last answer was "still moist", when after that. */
export function asksOf(s: Soil): Pick<Plant, "ask" | "still"> {
  const round = (days: number) => Math.round(days * 100) / 100
  return { ask: round(when(s.belief, s.base, caution(s.belief, s.kind), 0)), still: s.last && s.last.at !== s.since ? round(askOf(s)) : null }
}

/** The first day at whose end it is time to ask, up to `limit`: never the day of the last answer. After rain has filled the pot, `again` tells the new time from how long it was surely moist. */
export function firstDay(last: Wear, ask: number, place: Place | undefined, sky: Sky, limit: number, again = (_lo: number) => ask): number {
  const answered = sky.clock.day(last.at)
  let now = last, day = answered
  for (; day < limit; day++) {
    const before = now.lo
    now = wear(now, sky.clock.start(day + 1), place, sky)
    if (now.lo < before) ask = again(now.lo)
    if (now.x >= ask && day > answered) break
  }
  return day
}
const dayOf = (s: Soil, place: Place | undefined, sky: Sky, limit: number): number => (s.last ? firstDay(s.last, askOf(s), place, sky, limit, (lo) => askOf(s, lo)) : -Infinity)
/** When to check it: today, or a day to come. */
export const dueDay = (s: Soil, place: Place | undefined, sky: Sky, today: number): number => Math.max(today, dayOf(s, place, sky, today + 400))

/** Chance that it is dry by the end of that day. */
export function likely(s: Soil, place: Place | undefined, sky: Sky, day: number): number {
  if (s.since === null || !s.last) return 0.5
  const now = wear(s.last, sky.clock.start(day + 1), place, sky)
  return chance(s.belief, s.base, now.x, now.lo)
}

/** The reasons for that day, in whole days that add up: what is usual, this pot, the weather. */
export function why(s: Soil, place: Place | undefined, sky: Sky, today: number): { base: number; pot: number; weather: number; total: number } | null {
  if (s.since === null) return null
  const total = dayOf(s, place, sky, today + 400) - sky.clock.day(s.since)
  // the same caution on both sides, so that the difference is only what this pot has shown
  const base = Math.max(1, Math.round(when(start(s.level), s.base, caution(s.belief, s.kind)))), ask = Math.max(1, Math.round(askOf(s)))
  return { base, pot: ask - base, weather: total - ask, total }
}

export interface SoilDay { day: number; soil: "watered" | "full" | "half" | "low" | "check" | "dry" }
/** Seven days of soil: from the last watering, or with today among them, and the day of the check in sight. */
export function strip(s: Soil, place: Place | undefined, sky: Sky, today: number): SoilDay[] {
  if (s.since === null) return []
  const due = dueDay(s, place, sky, today), watered = sky.clock.day(s.since), ask = askOf(s)
  const first = Math.max(watered, Math.max(today + 2, Math.min(due + 1, today + 4)) - 6)
  return Array.from({ length: 7 }, (_, i): SoilDay => {
    const day = first + i
    if (day === watered) return { day, soil: "watered" }
    if (day >= due) return { day, soil: day === due ? "check" : "dry" }
    const left = 1 - wear({ at: s.since!, x: 0, lo: 0 }, sky.clock.start(day + 1), place, sky).x / ask
    return { day, soil: left > 0.66 ? "full" : left > 0.33 ? "half" : left > 0 ? "low" : "dry" }
  })
}
