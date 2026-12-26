/** What a clock on the wall shows there: the day, and the minutes since midnight. */
export interface LocalTime { day: string; minutes: number }

export function localTime(at: Date, tz: string): LocalTime {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(at).map((x) => [x.type, x.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) }
}

/** From the chosen time until midnight, unless it was already done that day. */
export function due(member: { remind_at: string; reminded: string | null }, now: LocalTime): boolean {
  const [h, m] = member.remind_at.split(":").map(Number)
  return member.reminded !== now.day && now.minutes >= h! * 60 + m!
}

export const DAY = 86_400_000
/** Days since 1970, to count with, and back to "2027-04-13". */
export const dayNumber = (iso: string): number => Date.parse(`${iso}T00:00:00Z`) / DAY
export const isoDay = (n: number): string => new Date(n * DAY).toISOString().slice(0, 10)

export interface Clock { /** The day at home at that moment. */ day(at: number): number; /** The moment that day begins there. */ start(day: number): number }
/** The days of a time zone. Asking the browser takes long, so it is asked once for a whole month: where the clocks change in it, also for the minute. */
export function clock(tz: string): Clock {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
  const ask = (at: number) => { const p = Object.fromEntries(parts.formatToParts(at).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year!, p.month! - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000 }
  const months = new Map<number, { before: number; after: number; from: number }>(), MONTH = 30 * DAY, MINUTE = 60_000
  const ahead = (at: number): number => {
    const m = Math.floor(at / MONTH)
    let is = months.get(m)
    if (!is) {
      let a = m * MONTH, b = a + MONTH
      const before = ask(a), after = ask(b)
      if (before !== after) while (b - a > MINUTE) { const half = a + Math.floor((b - a) / MINUTE / 2) * MINUTE; if (ask(half) === before) a = half; else b = half }
      months.set(m, is = { before, after, from: b })
    }
    return at < is.from ? is.before : is.after
  }
  return {
    day: (at) => Math.floor((at + ahead(at)) / DAY),
    // twice: on the day of the change, the first guess may stand on the wrong side of it
    start: (day) => { const guess = day * DAY - ahead(day * DAY); return day * DAY - ahead(guess) },
  }
}
