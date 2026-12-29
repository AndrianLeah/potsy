// How long the sun shines on one side of a house, through the year.
import { expect, test } from "vitest"
import { baseOf } from "../../shared/base.ts"
import { dayNumber } from "../../shared/day.ts"
import { sunAt, sunOn } from "../../shared/sun.ts"
import { FACES, type Place, type Plant } from "../../shared/types.ts"

const MILANO = 45.46, d = dayNumber, june = d("2027-06-21"), march = d("2027-03-21"), december = d("2027-12-21")
const balcony = (p: Partial<Place> = {}): Place => ({ id: "p", rev: 1, name: "Balcone", kind: "balcony", faces: null, sun: null, rain: 0, soil: null, position: 1, removed: 0, ...p })
const at = (p: Partial<Place>, day: number, lat: number | null = MILANO) => sunAt(balcony(p), lat, day)

test("the sun goes round the house: the south has it all year, the east half a day, the north only in summer", () => {
  const on = (day: number) => Object.fromEntries(FACES.map((f) => [f, sunOn(f, MILANO, day)])) as Record<(typeof FACES)[number], number>
  const [summer, spring, winter] = [on(june), on(march), on(december)]
  expect(summer.S).toBeGreaterThan(6); expect(summer.S).toBeLessThan(8)
  // high in June it is behind the house early and late, in March it never is
  expect(spring.S).toBeGreaterThan(summer.S)
  expect(winter.S).toBeGreaterThan(5); expect(winter.S).toBeLessThan(7)
  for (const day of [summer, spring, winter]) for (const [a, b] of [["E", "W"], ["SE", "SW"], ["NE", "NW"]] as const) expect(day[a], a).toBeCloseTo(day[b], 0)
  expect(summer.E).toBeGreaterThan(5); expect(winter.E).toBeLessThan(3.5)
  expect(summer.N).toBeGreaterThan(1); expect(summer.N).toBeLessThan(4.5); expect(winter.N).toBe(0)
})

test("turned round in the south of the world, and none in the winter of the far north", () => {
  expect(sunOn("N", -34, december)).toBeGreaterThan(4)
  expect(sunOn("S", -34, june)).toBe(0)
  expect(sunOn("S", 65, december)).toBe(0)
  expect(sunOn("S", 65, june)).toBeGreaterThan(7)
})

test("a balcony: worked out from its side, unless someone has corrected it", () => {
  expect(at({ faces: "E" }, june)).toBe(sunOn("E", MILANO, june))
  expect(at({}, june)).toBeUndefined()
  // a house in front: less in summer, and at most as much of the rest
  const less = { faces: "S", sun: 3 } as const
  expect(at(less, june)).toBeCloseTo(3)
  expect(at(less, december)!).toBeLessThan(sunOn("S", MILANO, december) / 2)
  // the low sun of winter never gets over that house
  expect(at({ faces: "S", winter: 0 }, december)).toBeCloseTo(0)
  expect(at({ faces: "S", winter: 0 }, june)).toBeCloseTo(sunOn("S", MILANO, june))
  // only the hours of summer are known: fewer in winter, as the days are shorter
  expect(at({ sun: 6 }, june)).toBeCloseTo(6)
  expect(at({ sun: 6 }, december)!).toBeGreaterThan(2); expect(at({ sun: 6 }, december)!).toBeLessThan(4.5)
  // south of the equator summer is in December
  expect(at({ sun: 6 }, december, -34)).toBeCloseTo(6)
  // no town yet
  expect(at({ faces: "S" }, june, null)).toBeGreaterThan(6)
  // in a room nobody counts them: what matters there is the window
  expect(at({ kind: "room", faces: "S", sun: 6 }, june)).toBeUndefined()
})

test("a pot in more sun is asked about sooner, also when nobody wrote the hours", () => {
  const herb = { id: "a", type: "herb", species: null, wild: null, pot: "medium" } as Plant, days = (p: Partial<Place>) => baseOf(herb, balcony(p), MILANO).days
  expect(days({ faces: "S" })).toBeLessThan(days({ faces: "N" }))
  expect(days({ faces: "N", sun: 8 })).toBeLessThan(days({ faces: "N" }))
})
