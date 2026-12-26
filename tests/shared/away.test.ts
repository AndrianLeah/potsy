import { expect, test } from "vitest"
import { visits, waits } from "../../shared/away.ts"
import { dayNumber as d, isoDay } from "../../shared/day.ts"
import { sky } from "../../shared/sky.ts"
import type { Weather } from "../../shared/types.ts"

test("cacti and succulents are not watered in advance", () => {
  expect(waits({ type: "succulent", species: null })).toBe(true); expect(waits({ type: null, species: "Aloe vera" })).toBe(true)
  expect(waits({ type: "herb", species: null })).toBe(false); expect(waits({ type: null, species: null })).toBe(false); expect(waits({ type: "herb", species: "constructor" })).toBe(false)
})

const HOME = { lat: 45.46, tz: "Europe/Rome" }, OUT = { kind: "balcony", rain: 0 } as const, WET = { kind: "balcony", rain: 1 } as const
/** Forty days of typical weather, in which a day counts for a day. */
const weather = (w: (day: string) => Partial<Weather> = () => ({})) => sky(Array.from({ length: 40 }, (_, i) => { const id = isoDay(d("2027-04-20") + i); return { id, rev: 1, et0: 3.5, rain: 0, radiation: 13.3, tmin: 12, tmax: 22, ...w(id) } }), HOME)
const pot = (id: string, ask: number, spot: typeof OUT | typeof WET = OUT) => ({ id, ask, spot })
const plan = (pots: ReturnType<typeof pot>[], leave = "2027-04-24", back = "2027-05-02", s = weather()) => {
  const { days, of } = visits(pots, d(leave), d(back), s), short = (n: number) => isoDay(n).slice(5)
  return { days: days.map(short), of: Object.fromEntries([...of].map(([id, list]) => [id, list.map(short)])) }
}

test("who lasts until the return is not on the list, and on the day they are back they water themselves", () => {
  expect(plan([pot("cactus", 30), pot("ficus", 8.5)])).toEqual({ days: [], of: {} })
  expect(plan([pot("ficus", 7.5)])).toEqual({ days: ["05-01"], of: { ficus: ["05-01"] } })
  expect(plan([])).toEqual({ days: [], of: {} })
})

test("as few visits as possible, and nobody waits longer than it can", () => {
  // the basil sets the days; the mint, due the day after one of them, is watered on it
  const { days, of } = plan([pot("basilico", 3), pot("menta", 4), pot("potos", 7), pot("cactus", 30)])
  expect(days).toEqual(["04-26", "04-29"])
  expect(of).toEqual({ basilico: ["04-26", "04-29"], menta: ["04-26", "04-29"], potos: ["04-29"] })
  // each pot, between two waterings, never goes beyond its own day
  const pots = Array.from({ length: 20 }, (_, i) => pot(`p${i}`, 1.3 + ((i * 7) % 11))), leave = d("2027-04-24"), back = d("2027-05-20"), all = visits(pots, leave, back, weather())
  for (const p of pots) {
    const waters = [leave - 1, ...(all.of.get(p.id) ?? []), back]
    waters.slice(1).forEach((day, i) => { expect(day - waters[i]!, `${p.id}, asked after ${p.ask}`).toBeLessThanOrEqual(Math.max(1, Math.ceil(p.ask))) })
  }
  expect(all.days).toEqual([...new Set([...all.of.values()].flat())].sort((a, b) => a - b))
})

test("the forecast counts: heat brings a visit forward, rain puts it off for whom it reaches", () => {
  const hot = weather((day) => (day <= "2027-04-28" ? { et0: 7 } : {})), rain = weather((day) => (day === "2027-04-25" ? { rain: 15 } : {}))
  expect(plan([pot("menta", 4)], undefined, undefined, hot).days[0]! < plan([pot("menta", 4)]).days[0]!).toBe(true)
  expect(plan([pot("menta", 4, WET)], undefined, undefined, rain).days[0]! > plan([pot("menta", 4)], undefined, undefined, rain).days[0]!).toBe(true)
})

test("nobody comes by on the day the others leave; a day away, a holiday over the end of the year, and one upside down", () => {
  expect(plan([pot("basilico", 1)], "2027-04-24", "2027-04-25")).toEqual({ days: [], of: {} })
  expect(plan([pot("basilico", 1)], "2027-04-24", "2027-04-27").days).toEqual(["04-25", "04-26"])
  expect(plan([pot("basilico", 1)], "2026-12-28", "2027-01-06", sky([], HOME)).days.length).toBeLessThan(4)
  expect(plan([pot("basilico", 1)], "2027-04-25", "2027-04-24")).toEqual({ days: [], of: {} })
})
