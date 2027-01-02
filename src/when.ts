import { DAY } from "../shared/day.ts"

/** The first letter large, for a sentence that may also stand in the middle of another. */
export const first = (text: string) => text.replace(/^\p{L}/u, (c) => c.toUpperCase())

/** Its first letter small, for the second of two things in one line; German writes its nouns large. */
export const inside = (lang: string, text: string) => (lang === "de" ? text : text.replace(/^\p{L}/u, (c) => c.toLocaleLowerCase(lang)))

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

/** Made the first time it is needed: each of these takes long, and a screen or a message uses few. */
const once = <T>(make: () => T) => { let is: T | undefined; return () => (is ??= make()) }

/** Days, hours and degrees in words: every browser knows them in every language. `dayOf` counts the days where the home is. */
export function dates(lang: string, dayOf: (at: number) => number = here) {
  const relative = once(() => new Intl.RelativeTimeFormat(lang, { numeric: "auto" })), near = (n: number, unit: "day" | "week" = "day") => relative().format(n, unit), one = lang === "fr" ? "1er" : lang === "pt-BR" ? "1º" : ""
  // the first of the month, before its name
  const written = (o: Intl.DateTimeFormatOptions) => { const f = once(() => new Intl.DateTimeFormat(lang, { ...o, timeZone: "UTC" })); return (day: number) => { const s = f().format(day * DAY); return one ? s.replace(/\b1(?=\s\p{L})/u, one) : s } }
  const long = written({ weekday: "long", day: "numeric", month: "long" }), weekday = written({ weekday: "long" }), date = written({ day: "numeric", month: "long" }), brief = written({ weekday: "short" }), number = written({ day: "numeric" }), withYear = written({ day: "numeric", month: "long", year: "numeric" })
  const unit = (unit: string, o: Intl.NumberFormatOptions = {}) => { const f = once(() => new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "long", ...o })); return (n: number) => (o.unitDisplay === "short" ? f().format(n).replace(/\s/g, "\u00A0") : f().format(n)) }
  const month = once(() => new Intl.DateTimeFormat(lang, { month: "long", timeZone: "UTC" })), middle = (m: number) => Date.UTC(2026, m - 1, 15)
  const degrees = unit("celsius", { unitDisplay: "short", maximumFractionDigits: 0 }), clock = once(() => new Intl.DateTimeFormat(lang, { timeStyle: "short" }))
  const between = (from: number, to: number) => (from === to ? month().format(middle(from)) : from < to ? month().formatRange(middle(from), middle(to)) : `${month().format(middle(from))} – ${month().format(middle(to))}`)
  const days = (at: number, now: number) => Math.min(0, dayOf(at) - dayOf(now))
  return {
    /** "today", "4 days ago". */
    ago: (at: number, now = Date.now()) => near(days(at, now)),
    /** "today", "tomorrow", "in 4 days". */
    ahead: (at: number, now = Date.now()) => near(Math.max(0, dayOf(at) - dayOf(now))),
    /** "Yesterday", "Friday 9 April". */
    day: (at: number, now = Date.now()) => first(days(at, now) >= -1 ? near(days(at, now)) : long(dayOf(at))),
    /** A day to come: "tomorrow", "Sunday", "30 April", and which of the three it is. */
    on: (day: number, today: number): [text: string, how: "near" | "week" | "date"] => (day - today < 2 ? [near(day - today), "near"] : day - today < 7 ? [weekday(day), "week"] : [date(day), "date"]),
    /** "20 March", "2 July 2026" for another year. */
    date: (day: number, today = day) => (Math.abs(day - today) > 300 ? withYear(day) : date(day)),
    /** "October 2025". */
    monthYear: written({ month: "long", year: "numeric" }),
    /** "Friday 23 April". */
    long,
    /** "tomorrow", "in 9 days", "in 3 weeks". */
    within: (day: number, today: number) => (day - today < 14 ? near(day - today) : near(Math.round((day - today) / 7), "week")),
    /** "Fri", "9". */
    short: (day: number): [weekday: string, number: string] => [brief(day), number(day)],
    hours: unit("hour"), days: unit("day"),
    speed: unit("kilometer-per-hour", { unitDisplay: "short", maximumFractionDigits: 0 }),
    rain: unit("millimeter", { unitDisplay: "short", maximumFractionDigits: 0 }),
    /** "+2 days". */
    more: unit("day", { signDisplay: "exceptZero" }),
    /** "March – September". Over the end of the year a browser would write the years too. */
    months: ([from, to]: readonly [number, number]) => first(between(from, to)),
    /** The same inside a sentence: "march – september". */
    during: ([from, to]: readonly [number, number]) => between(from, to),
    // no "-0"
    degrees: (n: number) => degrees(Math.round(n) + 0),
    /** The time on this phone. */
    time: (at: number) => clock().format(at),
  }
}
