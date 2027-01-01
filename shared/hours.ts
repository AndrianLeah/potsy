// The weather hour by hour, and the words for when something begins and when it was: the limits are ours.
import type { Clock } from "./day.ts"

type N = number | null
/** Hour by hour from `from`, a moment in ms: index i is the hour that begins i hours later. null where there is no value. °C, the WMO's code, km/h, mm, cm, %. */
export interface Hours { from: number; t: N[]; code: N[]; gust: N[]; rain: N[]; snow: N[]; wet: N[] }
export interface Hour { at: number; t: N; code: N; gust: N; rain: N; snow: N; wet: N }
export type Moment = "now" | "morning" | "noon" | "evening" | "night" | "tomorrow"
export type Past = "night" | "morning" | "day" | "yesterday"

const HOUR = 3_600_000
const KEYS = ["t", "code", "gust", "rain", "snow", "wet"] as const

/** As the server keeps them. Nothing where there are none, or something else. */
export function readHours(text: string | null | undefined): Hours | undefined {
  if (!text) return
  try {
    const is = JSON.parse(text) as Hours | null
    return is && Number.isSafeInteger(is.from) && KEYS.every((k) => Array.isArray(is[k])) ? is : undefined
  } catch { return }
}
/** Those that touch this stretch of time. */
export function hoursIn(hours: Hours, from: number, to: number): Hour[] {
  const out: Hour[] = []
  for (let i = Math.max(0, Math.floor((from - hours.from) / HOUR)); i < hours.t.length && hours.from + i * HOUR < to; i++) out.push({ at: hours.from + i * HOUR, t: hours.t[i] ?? null, code: hours.code[i] ?? null, gust: hours.gust[i] ?? null, rain: hours.rain[i] ?? null, snow: hours.snow[i] ?? null, wet: hours.wet[i] ?? null })
  return out
}
/** The first that are so, one after the other without a break. */
export function first(list: readonly Hour[], is: (h: Hour) => boolean): Hour[] {
  const from = list.findIndex(is), to = list.findIndex((h, i) => i > from && !is(h))
  return from < 0 ? [] : list.slice(from, to < 0 ? undefined : to)
}

const MORNING = 8, NOON = 12, EVENING = 18, NIGHT = 23
/** What the clock at home shows, in hours since midnight. */
export const hourAt = (at: number, clock: Clock): number => (at - clock.start(clock.day(at))) / HOUR
/** 8 in the morning at the end of the coming night, or of the one going on. */
export const dawn = (now: number, clock: Clock): number => clock.start(clock.day(now) + (hourAt(now, clock) < MORNING ? 0 : 1)) + MORNING * HOUR
/** Nobody goes out to look at leaves in the dark. */
export const isNight = (now: number, clock: Clock): boolean => { const h = hourAt(now, clock); return h < MORNING || h >= NIGHT }
/** When something begins, as one says it now. */
export function momentOf(at: number, now: number, clock: Clock): Moment {
  const h = hourAt(at, clock)
  if (at <= now) return "now"
  if (h < MORNING || h >= NIGHT) return "night"
  return clock.day(at) > clock.day(now) ? "tomorrow" : h < NOON ? "morning" : h < EVENING ? "noon" : "evening"
}
/** When something was, by the moment in which it ended. */
export function pastOf(end: number, now: number, clock: Clock): Past {
  // what ends as the clock strikes 8 was of the night
  const last = end - 1, h = hourAt(last, clock)
  if (h >= NIGHT || (h < MORNING && clock.day(last) === clock.day(now))) return "night"
  return clock.day(last) < clock.day(now) ? "yesterday" : h < NOON ? "morning" : "day"
}
