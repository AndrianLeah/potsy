/** The first letter large, for a sentence that may also stand in the middle of another. */
export const first = (text: string) => text.replace(/^\p{L}/u, (c) => c.toUpperCase())

const dayNumber = (at: number) => { const d = new Date(at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000 }

/** Days and hours in words: every browser knows them in every language. */
export function dates(lang: string) {
  const near = new Intl.RelativeTimeFormat(lang, { numeric: "auto" }), long = new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long" }), hour = new Intl.NumberFormat(lang, { style: "unit", unit: "hour", unitDisplay: "long" })
  return {
    /** "today", "4 days ago". */
    ago: (at: number, now = Date.now()) => near.format(Math.min(0, dayNumber(at) - dayNumber(now)), "day"),
    /** "Friday 9 April". */
    day: (at: number) => first(long.format(at)),
    hours: (n: number) => hour.format(n),
  }
}
