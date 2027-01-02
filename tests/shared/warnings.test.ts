// Which warnings of the weather hold, each with a case just inside and one just outside.
import { expect, test } from "vitest"
import { clock, DAY, dayNumber, isoDay } from "../../shared/day.ts"
import type { Hour, Hours } from "../../shared/hours.ts"
import { sky } from "../../shared/sky.ts"
import type { Answer, Place, Plant, Weather } from "../../shared/types.ts"
import { type Known, sameStorm, type Warning, warnings, type Weathered } from "../../shared/warnings.ts"

const HOME = { lat: 45.46, tz: "Europe/Rome" }, H = 3_600_000, D = dayNumber("2027-01-12"), c = clock(HOME.tz), at = (h: number) => c.start(D) + h * H
const place = (p: Partial<Place> = {}): Place => ({ id: "p", rev: 1, name: "Balcone", kind: "balcony", faces: null, sun: null, rain: 1, soil: null, position: 1, removed: 0, ...p })
const plant = (name: string, p: Partial<Plant> = {}): Plant => ({ id: name, rev: 1, name, type: "herb", place: "p", pot: "medium", species: null, wild: null, photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
const PLACES = new Map([["p", place()], ["roof", place({ id: "roof", rain: 0 })], ["in", place({ id: "in", kind: "room" })]])
const basil = plant("Basilico"), olive = plant("Olivo", { type: "mediterranean" }), tomato = plant("Pomodoro", { type: "fruitveg", species: "Solanum lycopersicum", pot: "ground" }), pothos = plant("Potos", { type: "climber", place: "in" })
const said = (of: Plant, when: number, note: string | null = null, kind: Answer["kind"] = "seen"): Answer => ({ id: `${of.id}${when}${note}`, rev: 1, plant: of.id, member: "m", kind, at: when, undone: 0, note })
/** Days alike around today, but for some. */
const days = (bend: Record<number, Partial<Weather>> = {}): Weather[] => Array.from({ length: 24 }, (_, i) => ({ id: isoDay(D + i - 12), rev: 1, et0: 3.5, rain: 0, radiation: 14, tmin: 12, tmax: 22, ...bend[i - 12] }))
/** Mild hours from six days ago, but for what `bend` says of an hour of today: below 0 they are of the days before. */
function hoursOf(bend: (h: number) => Partial<Hour> = () => ({})): Hours {
  const all = Array.from({ length: 240 }, (_, i) => ({ t: 15, code: 1, gust: 20, rain: 0, snow: 0, wet: 60, ...bend(i - 144) })), of = (k: "t" | "code" | "gust" | "rain" | "snow" | "wet") => all.map((h) => h[k])
  return { from: at(-144), t: of("t"), code: of("code"), gust: of("gust"), rain: of("rain"), snow: of("snow"), wet: of("wet") }
}
interface Case { hours?: Hours | undefined; weather?: Weather[]; plants?: Plant[]; answers?: Answer[]; spared?: Plant[] }
const known = (now: number, { hours, weather = days(), plants = [basil, olive, pothos], answers = [], spared = [] }: Case): Known => {
  const by = new Map<string, Answer[]>()
  for (const a of [...answers].sort((a, b) => b.at - a.at)) by.set(a.plant, [...(by.get(a.plant) ?? []), a])
  return { plants, places: PLACES, answers: by, sky: sky(weather, HOME), ...(hours && { hours }), spared, now }
}
const find = (kind: Weathered, now: number, is: Case): (Omit<Warning, "plants"> & { plants: string[] }) | undefined => { const w = warnings(known(at(now), is)).find((w) => w.kind === kind); return w && { ...w, plants: w.plants.map((p) => p.name) } }
/** From one hour up to another. */
const from = (a: number, b: number, set: Partial<Hour>) => hoursOf((h) => (h >= a && h < b ? set : {}))

test("a mild day asks for nothing", () => { expect(warnings(known(at(12), { hours: hoursOf() }))).toEqual([]) })

test("the cold of the day too, and named by the hour in which it begins", () => {
  const hours = from(9, 11, { t: -1 })
  expect(find("cold", 8, { hours })).toMatchObject({ moment: "morning", value: -1, plants: ["Basilico"], id: "cold 2027-01-12" })
  expect(find("cold", 10, { hours })).toMatchObject({ moment: "now", value: -1 })
  expect(find("cold", 12, { hours })).toBeUndefined()
  // until 8 of the morning after, and not later
  expect(find("cold", 20, { hours: from(31, 32, { t: -1 }) })?.moment).toBe("night")
  expect(find("cold", 20, { hours: from(32, 34, { t: -1 }) })).toBeUndefined()
  // the lowest of the whole stretch, but now that of this hour
  const falling = hoursOf((h) => ({ t: h < 18 ? 15 : h < 20 ? -1 : -5 }))
  expect(find("cold", 15, { hours: falling })).toMatchObject({ moment: "evening", value: -5 })
  expect(find("cold", 18.5, { hours: falling })).toMatchObject({ moment: "now", value: -1 })
})

test("an hour without a value hides nothing of the others", () => {
  const frost = (gap: number) => hoursOf((h) => (h === gap ? { t: null } : h >= 15 && h < 17 ? { t: -2 } : {}))
  // the frost of the day, which the lowest of the night does not know of
  for (const gap of [12, 16, 20, 31]) expect(find("cold", 10, { hours: frost(gap) }), `${gap}`).toMatchObject({ moment: "noon", value: -2, plants: ["Basilico"] })
  expect(find("cold", 15.5, { hours: frost(20) })).toMatchObject({ moment: "now", value: -2 })
  // the missing one may be the coldest: of the night the days know it
  const night = days({ 1: { tmin: -4 } }), gap = hoursOf((h) => (h === 30 ? { t: null } : {}))
  expect(find("cold", 20, { weather: night, hours: gap })).toMatchObject({ moment: "night", value: -4, plants: ["Basilico"] })
  expect(find("cold", 10, { weather: night, hours: frost(30) })).toMatchObject({ moment: "noon", value: -4 })
  // a mild day stays one, and without any value there are the days
  expect([find("cold", 20, { hours: gap }), find("chill", 20, { hours: gap })]).toEqual([undefined, undefined])
  expect(find("cold", 20, { weather: night, hours: hoursOf(() => ({ t: null })) })).toMatchObject({ moment: "night", value: -4 })
  // brought in, it is not said again
  expect(find("cold", 10, { hours: frost(20), weather: days({ 0: { tmin: -2 }, 1: { tmin: -2 } }), answers: [said(basil, at(9))] })).toBeUndefined()
})

test("at 0 or less it is frost, above it is only too cold for that plant", () => {
  const night = (t: number) => ({ hours: from(23, 30, { t }) })
  expect([find("cold", 20, night(0))?.value, find("chill", 20, night(0))]).toEqual([0, undefined])
  expect([find("cold", 20, night(3)), find("chill", 20, night(3))?.value, find("chill", 20, night(3))?.plants]).toEqual([undefined, 3, ["Basilico"]])
  expect([find("cold", 20, night(12)), find("chill", 20, night(12))]).toEqual([undefined, undefined])
  // already too cold, and frost to come: the frost is what is said
  expect(find("cold", 20, { hours: hoursOf((h) => ({ t: h < 23 ? 3 : -2 })) })).toMatchObject({ moment: "night", value: -2 })
})

test("brought in, it is not said again in the same spell", () => {
  const nights = days({ 0: { tmin: -2 }, 1: { tmin: -3 }, 2: { tmin: -1 }, 3: { tmin: 12 }, 4: { tmin: -2 } }), hours = hoursOf((h) => (h > 0 && (h % 24 < 7) ? { t: -2 } : {})), answers = [said(basil, at(20))]
  expect(find("cold", 20, { weather: nights, hours })).toBeDefined()
  for (const now of [20.5, 44]) expect(find("cold", now, { weather: nights, hours, answers }), `${now}`).toBeUndefined()
  // nothing but the cold is done
  expect(find("cold", 20.5, { weather: nights, hours, answers: [said(basil, at(20), "hail")] })).toBeDefined()
  // after a mild night it is another one: the hours do not reach so far, the days do
  expect([2, 4].map((n) => find("cold", 20 + 24 * (n - 1), { weather: nights, answers })?.plants)).toEqual([undefined, ["Basilico"]])
})

test("hail: perhaps, in the next twelve hours, for what no roof covers", () => {
  const roofed = plant("Salvia", { place: "roof" }), ice = (h: number, code = 96) => ({ hours: from(h, h + 1, { code }), plants: [basil, roofed, tomato, pothos] })
  expect(find("hail", 8, ice(15))).toMatchObject({ moment: "noon", plants: ["Basilico", "Pomodoro"] })
  expect(find("hail", 8, ice(20))?.moment).toBe("evening")
  expect(find("hail", 8, ice(21))).toBeUndefined()
  expect(find("hail", 8, ice(8, 99))?.moment).toBe("now")
  for (const code of [95, 97]) expect(find("hail", 8, ice(15, code))).toBeUndefined()
  // done: until the next morning, and the cold is another thing
  const answers = [said(basil, at(8), "hail"), said(tomato, at(8), "hail")]
  expect(find("hail", 14, { ...ice(15), answers })).toBeUndefined()
  expect(find("hail", 32, { ...ice(39), answers })).toBeDefined()
  // before eight it is for the hail of that day, not only until the night is over
  const early = [said(basil, at(7.5), "hail"), said(tomato, at(7.5), "hail")]
  expect(find("hail", 9, { ...ice(15), answers: early })).toBeUndefined()
  expect(find("hail", 9, { ...ice(20), answers: early })).toBeDefined()
  expect(find("hail", 8, { ...ice(15), answers: [said(basil, at(7.5))] })?.plants).toContain("Basilico")
})

test("wind: gusts of 65, for what stands outside in a pot", () => {
  const blow = (gust: number, a = 19, b = 22) => ({ hours: from(a, b, { gust }), plants: [basil, tomato, pothos] })
  expect(find("wind", 15, blow(65))).toMatchObject({ moment: "evening", value: 65, plants: ["Basilico"] })
  expect(find("wind", 15, blow(64.9))).toBeUndefined()
  // the strongest of what is to come, now that of this hour
  const rising = { hours: hoursOf((h) => (h >= 14 && h < 18 ? { gust: 60 + h - 9 } : {})) }
  expect(find("wind", 9, rising)).toMatchObject({ moment: "noon", value: 68 })
  expect(find("wind", 14.5, rising)).toMatchObject({ moment: "now", value: 65 })
  // sheltered once, for the whole storm and not for the next
  const answers = [said(basil, at(15), "wind")], long = { hours: hoursOf((h) => ((h >= 19 && h < 44) || h >= 66 ? { gust: 80 } : {})), plants: [basil], answers }
  expect([find("wind", 20, long), find("wind", 40, long)]).toEqual([undefined, undefined])
  expect(find("wind", 64, long)).toBeDefined()
})

test("heat: of today until six, then of tomorrow, and not at night", () => {
  const hot = { hours: hoursOf(), weather: days({ 0: { tmax: 35 }, 1: { tmax: 36 } }) }
  expect([8, 17.9, 18, 22.9].map((h) => { const w = find("heat", h, hot); return [w?.moment, w?.value] })).toEqual([["noon", 35], ["noon", 35], ["tomorrow", 36], ["tomorrow", 36]])
  expect([find("heat", 23, hot), find("heat", 5, hot)]).toEqual([undefined, undefined])
  expect(find("heat", 12, { ...hot, weather: days({ 0: { tmax: 34.9 }, 1: { tmax: 34.9 } }) })).toBeUndefined()
  expect(find("heat", 12, { ...hot, plants: [pothos] })).toBeUndefined()
})

test("rain: when it begins, for those it lets wait", () => {
  const rain = { hours: from(14, 16, { rain: 5 }), spared: [basil] }
  expect([8, 14.5, 17].map((h) => find("rain", h, rain)?.moment)).toEqual(["noon", "now", "morning"])
  expect(find("rain", 8, { ...rain, spared: [] })).toBeUndefined()
})

test("soaked: 30 mm in a day, and it has stopped", () => {
  const wet = (mm: number, more: Case = {}) => ({ hours: from(0, 6, { rain: mm / 6 }), plants: [basil, tomato, plant("Salvia", { place: "roof" }), pothos], ...more })
  expect(find("soak", 9, wet(30))).toMatchObject({ past: "night", plants: ["Basilico"], id: "soak 2027-01-12" })
  expect(find("soak", 9, wet(29.4))).toBeUndefined()
  expect(find("soak", 5, wet(60))).toBeUndefined()
  expect(find("soak", 31, wet(30))).toBeUndefined()
  // emptied: a few drops more do not ask again
  expect(find("soak", 15, { ...wet(30), hours: hoursOf((h) => (h >= 0 && h < 6 ? { rain: 5 } : h === 12 ? { rain: 0.5 } : {})), answers: [said(basil, at(9), "soak")] })).toBeUndefined()
})

test("snow: more than 5 cm, on what has branches, and not while it falls", () => {
  const white = (cm: number, plants = [basil, olive, plant("Alloro", { type: "shrub", place: "roof" })]) => ({ hours: from(2, 7, { snow: cm / 5 }), plants })
  expect(find("snow", 9, white(5.5))).toMatchObject({ past: "night", plants: ["Olivo"], id: "snow 2027-01-12" })
  expect(find("snow", 9, white(5))).toBeUndefined()
  const falling = find("snow", 6.5, white(10)); expect([falling?.moment, falling?.past, falling?.id]).toEqual(["now", undefined, "snow 2027-01-12"])
  expect(find("snow", 9, { ...white(10), answers: [said(olive, at(8), "snow")] })).toBeUndefined()
})

test("after a storm that could do harm, once it is over", () => {
  const storm = (set: Partial<Hour>, a = -5, b = -3) => ({ hours: from(a, b, set) })
  expect(find("after", 9, storm({ code: 96 }))).toMatchObject({ past: "yesterday", plants: ["Basilico", "Olivo"], id: "after 2027-01-11" })
  expect(find("after", 9, storm({ code: 95, gust: 65 }))).toBeDefined()
  expect(find("after", 9, storm({ code: 95, gust: 64 }))).toBeUndefined()
  expect(find("after", 9, storm({ code: 63, gust: 80 }))).toBeUndefined()
  expect(find("after", -4, storm({ code: 96 }))).toBeUndefined()
  expect(find("after", 21.5, storm({ code: 96 }))).toBeUndefined()
  expect(find("after", 14, storm({ code: 99 }, 9, 11))?.past).toBe("morning")
})

test("weather for late blight: two whole days, damp and never cold", () => {
  const damp = (wet: number, t = 14, last = 0) => ({ hours: hoursOf((h) => (h >= last - 48 && h < last ? { t, wet: ((h % 24) + 24) % 24 < wet ? 92 : 60 } : {})), plants: [tomato, basil] })
  expect(find("blight", 9, damp(6))).toMatchObject({ plants: ["Pomodoro"], id: "blight 2027-01-10" })
  expect(find("blight", 9, damp(5))).toBeUndefined()
  expect(find("blight", 9, damp(6, 9.9))).toBeUndefined()
  // for three days
  expect([-24, -48, -72].map((last) => find("blight", 9, damp(6, 14, last)) !== undefined)).toEqual([true, true, false])
  expect([6, 8].map((n) => find("blight", 9, { ...damp(6), answers: [said(tomato, at(9 - 24 * n), "blight")] }) !== undefined)).toEqual([false, true])
})

test("a new plant after three weeks, for a week, and only where the family was there before it", () => {
  const since = (days: number, before = 30, more: Answer[] = []) => ({ plants: [basil, olive], answers: [said(basil, at(9) - days * DAY, null, "watered"), said(olive, at(9) - (days + before) * DAY, null, "watered"), ...more] })
  expect([20, 21, 27, 28].map((n) => find("fresh", 12, since(n))?.plants)).toEqual([undefined, ["Basilico"], ["Basilico"], undefined])
  expect(find("fresh", 12, since(21, 29))).toBeUndefined()
  expect(find("fresh", 12, since(22, 30, [said(basil, at(9), "fresh")]))).toBeUndefined()
})

test("before they come in for the winter, once for each", () => {
  const cold = (n: number) => ({ weather: days({ [n]: { tmin: 2 } }), plants: [basil, { ...basil, id: "b2", name: "In terra", pot: "ground" as const }, pothos] })
  expect([1, 2, 7, 8].map((n) => find("inside", 12, cold(n))?.plants)).toEqual([undefined, ["Basilico"], ["Basilico"], undefined])
  expect([119, 121].map((n) => find("inside", 12, { ...cold(4), answers: [said(basil, at(12) - n * DAY, "inside")] }) !== undefined)).toEqual([false, true])
})

test("hours of some days ago, which end before the morning, count as none", () => {
  const weather = days({ 0: { tmin: 8 }, 1: { tmin: -3 } }), whole = hoursOf((h) => (h < 12 ? { rain: 5 } : {})), old = (until: number): Hours => ({ from: whole.from, ...Object.fromEntries((["t", "code", "gust", "rain", "snow", "wet"] as const).map((k) => [k, whole[k].slice(0, 144 + until)])) }) as Hours
  expect(find("cold", 20, { weather, hours: old(25) })).toMatchObject({ moment: "night", value: -3 })
  expect(find("soak", 20, { weather, hours: old(25) })).toBeUndefined()
  // up to 8 of the morning after is enough
  expect(find("cold", 20, { weather, hours: old(32) })).toBeUndefined(); expect(find("soak", 20, { weather, hours: old(32) })).toBeDefined()
})

test("the storm of the next day is another one, unless it is the one that was told", () => {
  const gusts = (...of: [number, number][]) => hoursOf((h) => (of.some(([a, b]) => h >= a && h < b) ? { gust: 80 } : {}))
  // told at 15 of the gusts from 18 to 20; calm for 21 hours
  expect(sameStorm(gusts([18, 20], [41, 43]), at(15), at(41))).toBe(false)
  expect(sameStorm(gusts([18, 20], [30, 32]), at(15), at(30))).toBe(true)
  // told at 15 of those of tomorrow at 14, also if the wind of this morning was another
  expect(sameStorm(gusts([6, 8], [38, 40]), at(15), at(38))).toBe(true)
  // what was told of never came
  expect(sameStorm(gusts([41, 43]), at(15), at(41))).toBe(false)
})

test("without hours it says what it said before, and is silent about the rest", () => {
  const weather = days({ 0: { tmin: -8, tmax: 36 }, 1: { tmin: -3, tmax: 37 } })
  const all = warnings(known(at(12), { weather, spared: [basil] }))
  expect(all.map((w) => [w.kind, w.moment, w.value])).toEqual([["cold", "night", -3], ["heat", "tomorrow", 37], ["rain", undefined, undefined]])
  // an hour that is missing says nothing: then the day does
  expect(warnings(known(at(12), { weather, hours: hoursOf((h) => (h === 20 ? { t: null } : {})) })).find((w) => w.kind === "cold")).toMatchObject({ moment: "night", value: -3 })
})
