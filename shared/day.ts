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
