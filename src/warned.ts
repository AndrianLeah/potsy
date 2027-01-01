// A warning of the weather, or of a new plant, in words: the same as a row of Today and as a message.
import type { Moment } from "../shared/hours.ts"
import type { Warning } from "../shared/warnings.ts"
import type { dates } from "./when.ts"
import type { Words } from "./words/it.ts"

const part = (m: Moment) => (m === "morning" || m === "noon" ? "day" : m)
/** `who`: the names of its plants, as they are listed there. */
export function words(is: Warning, t: Words, when: Pick<ReturnType<typeof dates>, "degrees" | "speed">, who: string): [title: string, detail: string] {
  const { kind, moment = "now", past = "day", value = 0, plants: of } = is, w = t.warn, m = part(moment)
  switch (kind) {
    case "cold": case "chill": { const n = when.degrees(value); return [m === "night" ? t.tonight(n) : m === "tomorrow" ? t.hotDay(n) : w.cold[m](n), t.shelter(who)] }
    case "heat": { const n = when.degrees(value); return moment === "tomorrow" ? [t.hotDay(n), t.hotAbout] : [w.cold.day(n), w.heatDo] }
    case "hail": return [w.hail[moment], w.hailDo(who)]
    case "wind": return [w.wind[m](when.speed(value)), w.windDo]
    case "rain": return [m === "now" ? t.rainy : w.rain[m], t.canWait(who)]
    case "soak": return [past === "night" ? w.soak.night : w.soak.day, w.soakDo(who)]
    case "snow": return is.moment ? [w.snowing, w.snowingDo] : [w.snow[past === "morning" ? "day" : past], w.snowDo]
    case "after": return [w.after[past], w.afterDo]
    case "blight": return [w.blight, w.blightDo(who)]
    case "fresh": return [w.fresh(of.length), w.freshDo(who, of.length)]
    case "inside": return [w.inside, w.insideDo(who)]
  }
}
