// What the weather, or the time a plant has been here, asks for today. The limits and where they come from: docs/research/warnings.md.
import { outside, shelterOf } from "./base.ts"
import { dawn, type Hour, type Hours, hoursIn, isNight, type Moment, momentOf, type Past, pastOf } from "./hours.ts"
import { type Clock, DAY, HOUR, isoDay } from "./day.ts"
import { cold, goesOn, HOT, night as nightAt, type Sky } from "./sky.ts"
import type { Answer, Place, Plant } from "./types.ts"

export type Weathered = "cold" | "chill" | "hail" | "wind" | "heat" | "rain" | "soak" | "snow" | "after" | "blight" | "fresh" | "inside"
/** `moment`: when it begins; `past`: when it was. Both missing: nobody knows. */
export interface Warning { kind: Weathered; moment?: Moment; past?: Past; /** °C or km/h. */ value?: number; plants: Plant[]; /** Another thing said, another id. */ id: string }
export interface Known { plants: readonly Plant[]; places: ReadonlyMap<string, Place>; /** Of each plant, the latest first. */ answers: ReadonlyMap<string, readonly Answer[]>; sky: Sky; hours?: Hours; /** Plants that today's rain lets wait. */ spared: readonly Plant[]; now: number; /** How far to look for cold and wind, where it is not until 8 after the coming night. */ until?: number }

/** Gusts in km/h, rain in mm in a day, snow in cm in a day, days since a plant came. */
export const GUST = 65, DOWNPOUR = 30, SNOWED = 5, APART = 21
/** So long without it, and the next is another storm, rain or snow. */
const CALM = 12 * HOUR
/** How far ahead hail is looked for. */
export const HAIL = 12 * HOUR
/** Nobody hears that a plant is new where the family itself is: days the app was in use before it came, and days it is said. */
const SETTLED = 30, WEEK = 7
/** Once for each plant in so many days: one winter. */
const WINTER = 120

export const hail = (h: Hour) => h.code === 96 || h.code === 99
/** 97 is a heavy one without hail. */
const thunder = (h: Hour) => h.code !== null && h.code >= 95
const gale = (h: Hour) => h.gust !== null && h.gust >= GUST
const sum = (list: readonly Hour[], of: "rain" | "snow") => Math.round(list.reduce((n, h) => n + (h[of] ?? 0), 0) * 10) / 10

/** Whether who heard of hail then, or saw to it, knew of this one: it was in the hours that were looked at, or the same night. */
export const sameHail = (then: number, at: number, now: number, clock: Clock): boolean => at < then + HAIL || now < dawn(then, clock)
/** Whether the wind of this moment is the storm that was spoken of then, the first to come within a day: since that one began it was never calm for long. */
export function sameStorm(hours: Hours, then: number, at: number): boolean {
  const [one, ...more] = hoursIn(hours, then, at + HOUR).filter(gale)
  if (one && one.at >= then + DAY) return false
  let last = (one?.at ?? at) + HOUR
  for (const h of more) { if (h.at - last >= CALM) return false; last = h.at + HOUR }
  return true
}

export function warnings(k: Known): Warning[] {
  const { sky, now } = k, { clock } = sky, today = clock.day(now), day = isoDay(today), until = k.until ?? dawn(now, clock), dark = isNight(now, clock)
  // a phone without a network for days still has the old ones: where they end too early nobody knows what comes, and the days say more
  const hours = k.hours && k.hours.from + k.hours.t.length * HOUR >= until ? k.hours : undefined
  const placeOf = (p: Plant) => (p.place ? k.places.get(p.place) : undefined)
  const here = k.plants.filter((p) => !p.removed && !p.ended), out = here.filter((p) => { const place = placeOf(p); return !place?.removed && outside(place) }), pots = out.filter((p) => p.pot !== "ground" && p.pot !== "bed")
  /** When someone last said that this was done for it. Without a note it is the cold, as before there were others. */
  const doneAt = (p: Plant, kind?: Weathered): number => k.answers.get(p.id)?.find((a) => a.kind === "seen" && (a.note ?? undefined) === kind)?.at ?? -Infinity
  const ahead = hours ? hoursIn(hours, now, until) : [], past = hours ? hoursIn(hours, now - DAY, now) : []
  const going = (is: (h: Hour) => boolean) => { const h = ahead[0]; return h !== undefined && is(h) }
  /** The day on which what ended then began: another one comes after a calm. */
  const began = (is: (h: Hour) => boolean, last: number): string => {
    let from = last
    for (const h of hoursIn(hours!, hours!.from, last).reverse()) { if (is(h)) from = h.at; else if (from - h.at >= CALM) break }
    return isoDay(clock.day(from))
  }
  const all: Warning[] = [], add = (is: Warning) => { if (is.plants.length) all.push(is) }

  // the cold: brought in once, it holds as long as the days stay too cold
  const night = nightAt(sky, now), inside = (p: Plant) => { const at = doneAt(p); return at > 0 && goesOn(nightAt(sky, at), night, sky, (w) => w.tmin < shelterOf(p)) }
  const known = ahead.filter((h) => h.t !== null)
  if (known.length) {
    // an hour without a value may be the coldest: of the night, the days know how cold it gets
    const low = Math.min(...known.map((h) => h.t!), known.length < ahead.length ? sky.at(night)?.tmin ?? Infinity : Infinity), plants = out.filter((p) => low < shelterOf(p) && !inside(p)), stands = Math.max(...plants.map(shelterOf))
    const begins = known.find((h) => h.t! < stands && (low > 0 || h.t! <= 0)), kind = low > 0 ? "chill" : "cold", moment = begins ? momentOf(begins.at, now, clock) : "night"
    add({ kind, moment, value: moment === "now" ? begins!.t! : low, plants, id: `${kind} ${day}` })
  } else {
    const low = sky.at(night)?.tmin ?? 0, kind = low > 0 ? "chill" : "cold"
    add({ kind, moment: "night", value: low, plants: cold(here, k.places, new Map(here.flatMap((p) => { const at = doneAt(p); return at > 0 ? [[p.id, nightAt(sky, at)] as const] : [] })), sky, night), id: `${kind} ${day}` })
  }

  if (hours) {
    // only the coming hours: from one day to the next this forecast is a guess
    const [ice] = hoursIn(hours, now, now + HAIL + 1).filter(hail)
    if (ice) add({ kind: "hail", moment: momentOf(ice.at, now, clock), plants: out.filter((p) => placeOf(p)!.rain !== 0 && !(doneAt(p, "hail") > 0 && sameHail(doneAt(p, "hail"), ice.at, now, clock))), id: `hail ${day}` })

    const [blow] = ahead.filter(gale)
    if (blow) {
      const moment = momentOf(blow.at, now, clock)
      /** Sheltered for this storm, until it has been calm for long. */
      const sheltered = (p: Plant) => {
        const at = doneAt(p, "wind")
        return at > 0 && sameStorm(hours, at, blow.at)
      }
      add({ kind: "wind", moment, value: moment === "now" ? blow.gust! : Math.max(...ahead.map((h) => h.gust ?? 0)), plants: pots.filter((p) => !sheltered(p)), id: `wind ${day}` })
    }
  }

  // without the hours as before there were any: only that of tomorrow
  const evening = clock.hour(now) >= 18, hot = (n: number) => { const w = sky.at(today + n); return w && w.tmax >= HOT ? w.tmax : undefined }
  const heat = hours && !evening ? hot(0) : undefined, next = hot(1)
  if (!hours || !dark) { if (heat !== undefined) add({ kind: "heat", moment: "noon", value: heat, plants: out, id: `heat ${day}` }); else if (next !== undefined) add({ kind: "heat", moment: "tomorrow", value: next, plants: out, id: `heat ${day}` }) }

  if (k.spared.length) {
    const wet = (h: Hour) => (h.rain ?? 0) > 0, [drops] = ahead.filter(wet), fell = hours && past.findLast(wet)
    // what has already fallen is of today as well
    const moment = drops ? momentOf(drops.at, now, clock) : fell ? "morning" : undefined
    add({ kind: "rain", ...(moment && { moment }), plants: [...k.spared], id: `rain ${drops ? isoDay(clock.day(drops.at)) : day}` })
  }

  if (hours) {
    /** What fell in the last day, since someone last saw to it. */
    const since = (p: Plant, kind: "soak" | "snow" | "after") => hoursIn(hours, Math.max(now - DAY, doneAt(p, kind)), now)
    const wet = (h: Hour) => (h.rain ?? 0) > 0, white = (h: Hour) => (h.snow ?? 0) > 0
    const rained = past.findLast(wet)
    if (rained && !going(wet)) add({ kind: "soak", past: pastOf(rained.at + HOUR, now, clock), plants: pots.filter((p) => placeOf(p)!.rain === 1 && sum(since(p, "soak"), "rain") >= DOWNPOUR), id: `soak ${began(wet, rained.at + HOUR)}` })

    const snowed = past.findLast(white)
    if (snowed) add({ kind: "snow", ...(going(white) ? { moment: "now" as const } : { past: pastOf(snowed.at + HOUR, now, clock) }), plants: out.filter((p) => (p.type === "shrub" || p.type === "tree" || p.type === "mediterranean") && placeOf(p)!.rain !== 0 && sum(since(p, "snow"), "snow") > SNOWED), id: `snow ${began(white, snowed.at + HOUR)}` })

    const harmed = (h: Hour) => thunder(h) && (hail(h) || gale(h)), storm = past.findLast(thunder)
    if (storm && !going(thunder)) add({ kind: "after", past: pastOf(storm.at + HOUR, now, clock), plants: out.filter((p) => since(p, "after").some(harmed)), id: `after ${began(thunder, storm.at + HOUR)}` })

    // two whole days in a row, each never below 10 °C and with six damp hours: then the spores of late blight grow
    const damp = (d: number) => { const list = hoursIn(hours, clock.start(d), clock.start(d + 1)); return list.length >= 23 && list.every((h) => h.t !== null && h.t >= 10) && list.filter((h) => h.wet !== null && h.wet >= 90).length >= 6 }
    const second = [1, 2, 3].map((n) => today - n).find((d) => damp(d) && damp(d - 1))
    if (second !== undefined) {
      let from = second - 1
      while (damp(from - 1)) from--
      add({ kind: "blight", plants: out.filter((p) => /^Solanum (lycopersicum|tuberosum)\b/.test(p.species ?? "") && now - doneAt(p, "blight") > WEEK * DAY), id: `blight ${isoDay(from)}` })
    }
  }

  const came = (list: readonly Answer[] | undefined) => (list?.length ? clock.day(Math.min(...list.map((a) => a.at))) : undefined), opened = Math.min(...[...k.answers.values()].map((list) => came(list) ?? Infinity))
  const fresh = here.filter((p) => { const from = came(k.answers.get(p.id)); return from !== undefined && from - opened >= SETTLED && today - from >= APART && today - from < APART + WEEK && doneAt(p, "fresh") < 0 })
  add({ kind: "fresh", plants: fresh, id: `fresh ${fresh.map((p) => p.id).sort().join(" ")}` })

  const chilly = (p: Plant, ...days: number[]) => days.some((n) => { const w = sky.at(today + n); return w !== undefined && w.tmin < shelterOf(p) })
  // where it is that cold already it has come in, or the cold is said
  const soon = pots.filter((p) => chilly(p, 2, 3, 4, 5, 6, 7) && !chilly(p, 0, 1) && now - doneAt(p, "inside") > WINTER * DAY)
  add({ kind: "inside", plants: soon, id: `inside ${soon.map((p) => p.id).sort().join(" ")}` })
  return all
}
