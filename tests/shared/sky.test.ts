import { expect, test } from "vitest"
import { clock, dayNumber, isoDay } from "../../shared/day.ts"
import { cold, night, sky, wear } from "../../shared/sky.ts"
import type { Place, Plant, Weather } from "../../shared/types.ts"

const HOME = { lat: 45.46, tz: "Europe/Rome" }, d = dayNumber
/** So many days alike, from the first. */
const days = (from: string, n: number, w: Partial<Weather> = {}): Weather[] => Array.from({ length: n }, (_, i) => ({ id: isoDay(d(from) + i), rev: 1, et0: 3.5, rain: 0, radiation: 14, tmin: 12, tmax: 22, ...w }))
const place = (p: Partial<Place> = {}): Place => ({ id: "p", rev: 1, name: "Balcone", kind: "balcony", faces: null, sun: null, rain: 0, soil: null, position: 1, removed: 0, ...p })
const plant = (name: string, type: Plant["type"], p: Partial<Plant> = {}): Plant => ({ id: name, rev: 1, name, type, place: "p", pot: "medium", species: null, wild: null, photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
const noon = (iso: string) => Date.parse(`${iso}T10:00:00Z`)

test("a day is the home's day, also around the change of the clocks and seen from elsewhere", () => {
  const rome = clock("Europe/Rome")
  // 28 March 2027: clocks go from 2 to 3
  for (const [at, day] of [["2027-03-27T22:59:00Z", "2027-03-27"], ["2027-03-27T23:01:00Z", "2027-03-28"], ["2027-03-28T21:59:00Z", "2027-03-28"], ["2027-03-28T22:01:00Z", "2027-03-29"], ["2027-10-30T22:01:00Z", "2027-10-31"], ["2027-10-31T22:59:00Z", "2027-10-31"], ["2027-10-31T23:01:00Z", "2027-11-01"]] as const)
    expect(isoDay(rome.day(Date.parse(at))), at).toBe(day)
  expect(new Date(rome.start(d("2027-03-29"))).toISOString()).toBe("2027-03-28T22:00:00.000Z")
  expect(new Date(rome.start(d("2027-03-28"))).toISOString()).toBe("2027-03-27T23:00:00.000Z")
  expect(isoDay(clock("Asia/Tokyo").day(Date.parse("2027-04-13T15:30:00Z")))).toBe("2027-04-14")
})

test("a hot day counts for more than a cool one, and a room feels only the light", () => {
  const hot = sky(days("2027-07-01", 1, { et0: 7, radiation: 28 }), HOME), cool = sky(days("2027-07-01", 1, { et0: 1, radiation: 7 }), HOME), day = d("2027-07-01")
  expect(hot.typical(day, true)).toBeCloseTo(2)
  expect(cool.typical(day, true)).toBeCloseTo(0.29, 1)
  expect(hot.typical(day, false)).toBeLessThan(1.4)
  expect(cool.typical(day, false)).toBeGreaterThan(0.8)
})

test("without weather the season decides, turned round in the south", () => {
  const north = sky([], HOME), south = sky([], { lat: -34, tz: "Europe/Rome" }), july = d("2027-07-15"), january = d("2027-01-15")
  expect(north.typical(july, true)).toBeGreaterThan(1.2)
  expect(north.typical(january, true)).toBeLessThan(0.3)
  expect(south.typical(july, true)).toBeLessThan(0.5)
  expect(south.typical(january, true)).toBeGreaterThan(1)
  // and when no town was chosen
  expect(sky([], { lat: null, tz: "Europe/Rome" }).typical(july, true)).toBeCloseTo(north.typical(july, true))
})

test("days add up, with their parts, and rain wets only what it reaches", () => {
  const s = sky([...days("2027-04-10", 3), ...days("2027-04-13", 1, { rain: 4 }), ...days("2027-04-14", 1, { rain: 15 }), ...days("2027-04-15", 3)], HOME)
  const from = { at: s.clock.start(d("2027-04-10")), x: 0, lo: 0 }, end = (iso: string) => s.clock.start(d(iso) + 1), dry = place(), open = place({ rain: 1 })
  expect(wear(from, end("2027-04-12"), dry, s).x).toBeCloseTo(3)
  expect(wear(from, noon("2027-04-12"), dry, s).x).toBeCloseTo(2.5)
  expect(wear(from, end("2027-04-15"), dry, s).x).toBeCloseTo(6)
  expect(wear({ ...from, lo: 3 }, end("2027-04-13"), open, s)).toMatchObject({ x: expect.closeTo(4 * (1 - 4 / 12)), lo: expect.closeTo(4 * (1 - 4 / 12)) })
  expect(wear(from, end("2027-04-15"), open, s).x).toBeCloseTo(1)
  // at noon nobody knows yet whether it has fallen
  expect(wear(from, noon("2027-04-14"), open, s).x).toBeGreaterThan(2)
  // in the open ground it takes back the days it gives water for, no more
  expect(wear({ ...from, x: 9, lo: 8 }, end("2027-04-13"), { ...open, ground: true }, s)).toMatchObject({ x: expect.closeTo(13 - 4 / 3.5), lo: 8 })
  expect(wear({ ...from, x: 9, lo: 8.5 }, end("2027-04-14"), { ...open, ground: true }, s)).toMatchObject({ x: expect.closeTo(14 - 19 / 3.5), lo: 8.5 })
  expect(wear(from, end("2027-04-14"), { ...open, ground: true }, s)).toMatchObject({ x: 0, lo: 0 })
  // rain does not come into a room, whatever its switch says
  expect(wear(from, end("2027-04-15"), place({ kind: "room", rain: 1 }), s).x).toBeGreaterThan(5)
  // a balcony where only a little is blown in: a third of it, and a shower does nothing
  expect(wear(from, end("2027-04-13"), place({ rain: 2 }), s).x).toBeCloseTo(4)
  expect(wear(from, end("2027-04-14"), place({ rain: 2 }), s).x).toBeCloseTo(5 * (1 - 4.5 / 12))
  // the sun of winter is shorter there, and the same day dries less
  const side = place({ faces: "E" }), over = (day: string) => { const w = sky(days(day, 1), HOME); return wear({ at: w.clock.start(d(day)), x: 0, lo: 0 }, w.clock.start(d(day) + 1), side, w).x }
  expect(over("2027-06-21")).toBeCloseTo(1)
  expect(over("2027-12-21")).toBeLessThan(0.9)
  expect(over("2027-12-21")).toBeGreaterThan(0.7)
  // backwards or nowhere: nothing happens
  expect(wear(from, from.at - 1000, dry, s).x).toBe(0)
})

test("the coming night is tomorrow's, but after midnight it is the one going on", () => {
  const s = sky([], HOME)
  expect(isoDay(night(s, Date.parse("2027-04-13T13:00:00Z")))).toBe("2027-04-14")
  expect(isoDay(night(s, Date.parse("2027-04-13T00:30:00Z")))).toBe("2027-04-13")
  // until eight by the clock, also where an hour is missing or comes twice
  expect(["2027-03-28T05:59:00Z", "2027-03-28T06:00:00Z", "2027-10-31T06:59:00Z", "2027-10-31T07:00:00Z"].map((t) => isoDay(night(s, Date.parse(t))))).toEqual(["2027-03-28", "2027-03-29", "2027-10-31", "2027-11-01"])
})

test("a hardy plant stands more cold in the ground than in a pot; one that no frost may touch does not", () => {
  const all = (["medium", "ground"] as const).flatMap((pot) => [["Pesco", "Prunus persica"], ["Basilico", "Ocimum basilicum"]].map(([name, species]) => plant(`${name} ${pot}`, "tree", { species, pot })))
  const at = (tmin: number) => cold(all, new Map([["p", place()]]), new Map(), sky(days("2027-04-14", 1, { tmin }), HOME), d("2027-04-14")).map((p) => p.name)
  expect(at(-6)).toEqual(["Pesco medium", "Basilico medium", "Basilico ground"])
  expect(at(-11)).toEqual(["Pesco medium", "Basilico medium", "Pesco ground", "Basilico ground"])
  expect(at(4)).toEqual(["Basilico medium", "Basilico ground"])
})

test("the cold names the plants outside that cannot stand it", () => {
  const all = [plant("Basilico", "herb"), plant("Rosmarino", "mediterranean"), plant("Potos", "climber", { place: "in" }), plant("Senza tipo", null), plant("Menta", "herb", { removed: 1 })]
  const places = new Map([["p", place()], ["in", place({ id: "in", kind: "room" })]]), at = (tmin: number) => cold(all, places, new Map(), sky(days("2027-04-14", 1, { tmin }), HOME), d("2027-04-14")).map((p) => p.name)
  expect(at(12)).toEqual([])
  expect(at(4)).toEqual(["Basilico"])
  expect(at(-1)).toEqual(["Basilico", "Senza tipo"])
  expect(at(-8)).toEqual(["Basilico", "Rosmarino", "Senza tipo"])
  // a place that was removed says nothing about where they are now
  expect(cold(all, new Map([["p", place({ removed: 1 })]]), new Map(), sky(days("2027-04-14", 1, { tmin: -8 }), HOME), d("2027-04-14"))).toEqual([])
  // no forecast, no alarm
  expect(cold(all, places, new Map(), sky([], HOME), d("2027-01-14"))).toEqual([])
})

test("done holds until a night the plant can stand has passed", () => {
  const nights = [4, 5, 3, 12, 6], s = sky(nights.flatMap((tmin, i) => days(isoDay(d("2027-04-14") + i), 1, { tmin })), HOME), basil = [plant("Basilico", "herb")], places = new Map([["p", place()]])
  const seen = new Map([["Basilico", d("2027-04-14")]]), told = (i: number) => cold(basil, places, seen, s, d("2027-04-14") + i).length
  expect([0, 1, 2, 3, 4].map(told)).toEqual([0, 0, 0, 0, 1])
  // a night nobody measured may have been a mild one: better to say it again
  const gap = sky([...days("2027-04-14", 1, { tmin: 4 }), ...days("2027-04-16", 1, { tmin: 4 })], HOME)
  expect(cold(basil, places, seen, gap, d("2027-04-16"))).toHaveLength(1)
})
