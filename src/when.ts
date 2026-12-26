import { DAY } from "../shared/day.ts"

/** The first letter large, for a sentence that may also stand in the middle of another. */
export const first = (text: string) => text.replace(/^\p{L}/u, (c) => c.toUpperCase())

/** "Basil, mint and 2 more". */
export function listed(lang: string, names: string[], more: (n: number) => string, most = 3): string {
  const shown = names.length > most + 1 ? [...names.slice(0, most), more(names.length - most)] : names
  return new Intl.ListFormat(lang).format(shown)
}

/** Sentences one after the other: Chinese and Japanese put no space between them. */
export const said = (...sentences: string[]) => sentences.join(" ").replaceAll("。 ", "。")

/** Without its last full stop, for the second line of a row. */
export const bare = (text: string) => text.replace(/[.。]$/, "")

/** The day it is on this phone. */
const here = (at: number) => { const d = new Date(at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY }

/** Days, hours and degrees in words: every browser knows them in every language. `dayOf` counts the days where the home is. */
export function dates(lang: string, dayOf: (at: number) => number = here) {
  const near = new Intl.RelativeTimeFormat(lang, { numeric: "auto" }), one = lang === "fr" ? "1er" : lang === "pt-BR" ? "1º" : ""
  // the first of the month, before its name
  const written = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat(lang, { ...o, timeZone: "UTC" }); return (day: number) => { const s = f.format(day * DAY); return one ? s.replace(/\b1(?=\s\p{L})/u, one) : s } }
  const long = written({ weekday: "long", day: "numeric", month: "long" }), weekday = written({ weekday: "long" }), date = written({ day: "numeric", month: "long" }), brief = written({ weekday: "short" }), number = written({ day: "numeric" }), withYear = written({ day: "numeric", month: "long", year: "numeric" })
  const unit = (unit: string, o: Intl.NumberFormatOptions = {}) => { const f = new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "long", ...o }); return (n: number) => f.format(n) }
  const month = new Intl.DateTimeFormat(lang, { month: "long", timeZone: "UTC" }), middle = (m: number) => Date.UTC(2026, m - 1, 15)
  const degrees = unit("celsius", { unitDisplay: "short", maximumFractionDigits: 0 }), clock = new Intl.DateTimeFormat(lang, { timeStyle: "short" })
  const days = (at: number, now: number) => Math.min(0, dayOf(at) - dayOf(now))
  return {
    /** "today", "4 days ago". */
    ago: (at: number, now = Date.now()) => near.format(days(at, now), "day"),
    /** "today", "tomorrow", "in 4 days". */
    ahead: (at: number, now = Date.now()) => near.format(Math.max(0, dayOf(at) - dayOf(now)), "day"),
    /** "Yesterday", "Friday 9 April". */
    day: (at: number, now = Date.now()) => first(days(at, now) >= -1 ? near.format(days(at, now), "day") : long(dayOf(at))),
    /** A day to come: "tomorrow", "Sunday", "30 April", and which of the three it is. */
    on: (day: number, today: number): [text: string, how: "near" | "week" | "date"] => (day - today < 2 ? [near.format(day - today, "day"), "near"] : day - today < 7 ? [weekday(day), "week"] : [date(day), "date"]),
    /** "20 March", "2 July 2026" for another year. */
    date: (day: number, today = day) => (Math.abs(day - today) > 300 ? withYear(day) : date(day)),
    /** "October 2025". */
    monthYear: written({ month: "long", year: "numeric" }),
    /** "Friday 23 April". */
    long,
    /** "tomorrow", "in 9 days", "in 3 weeks". */
    within: (day: number, today: number) => (day - today < 14 ? near.format(day - today, "day") : near.format(Math.round((day - today) / 7), "week")),
    /** "Fri", "9". */
    short: (day: number): [weekday: string, number: string] => [brief(day), number(day)],
    hours: unit("hour"), days: unit("day"),
    rain: unit("millimeter", { unitDisplay: "short", maximumFractionDigits: 0 }),
    /** "+2 days". */
    more: unit("day", { signDisplay: "exceptZero" }),
    /** "March – September". Over the end of the year a browser would write the years too. */
    months: ([from, to]: readonly [number, number]) => first(from === to ? month.format(middle(from)) : from < to ? month.formatRange(middle(from), middle(to)) : `${month.format(middle(from))} – ${month.format(middle(to))}`),
    // no "-0"
    degrees: (n: number) => degrees(Math.round(n) + 0),
    /** The time on this phone. */
    time: (at: number) => clock.format(at),
  }
}
