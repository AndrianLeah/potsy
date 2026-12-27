// When it is time for a job of the year, and when again.
import { expect, test } from "vitest"
import { dayNumber, isoDay } from "../../shared/day.ts"
import { againAfter, JOBS, jobsOf, mixOf, turnOf } from "../../shared/jobs.ts"

const turn = (months: [number, number], last: string | undefined, today: string, every?: number, lat: number | null = 45) => isoDay(turnOf(months, lat, last ? dayNumber(last) : undefined, dayNumber(today), every))

test("once a year: open, done, and open again a year later", () => {
  expect(turn([3, 5], undefined, "2027-01-10")).toBe("2027-03-01")
  expect(turn([3, 5], undefined, "2027-04-10")).toBe("2027-03-01")
  expect(turn([3, 5], "2027-04-02", "2027-04-10")).toBe("2028-03-01")
  expect(turn([3, 5], "2026-04-02", "2027-04-10")).toBe("2027-03-01")
  // over the end of the year, and in the south
  expect(turn([12, 1], "2026-12-20", "2027-01-10")).toBe("2027-12-01")
  expect(turn([12, 1], "2026-01-20", "2027-01-10")).toBe("2026-12-01")
  expect(turn([11, 3], "2026-11-02", "2027-03-30")).toBe("2027-11-01")
  expect(turn([3, 5], "2026-10-02", "2026-11-10", undefined, -34)).toBe("2027-09-01")
  // pruned in winter: the other time of the same plant is still to come
  expect([turn([1, 2], "2027-01-20", "2027-01-25"), turn([7, 8], "2027-01-20", "2027-01-25")]).toEqual(["2028-01-01", "2027-07-01"])
})

test("the tips of an herb are picked all summer, those of a shrub once", () => {
  expect([againAfter("tips", "herb"), againAfter("spent", "shrub"), againAfter("tips", "shrub"), againAfter("back", "herb")]).toEqual([14, 14, undefined, undefined])
})

test("a month or two early counts as done", () => {
  expect(turn([3, 5], "2027-02-20", "2027-02-25")).toBe("2028-03-01")
  expect(turn([3, 5], "2027-02-20", "2027-03-02")).toBe("2028-03-01")
  // but what was done in autumn was for the year before
  expect(turn([3, 5], "2026-10-20", "2027-03-02")).toBe("2027-03-01")
})

test("done on any day of its time, every job of every plant is over until next year", () => {
  for (const lat of [45, -34]) for (const [name, j] of Object.entries(JOBS)) for (const [a, b] of j.prune ?? []) {
    const open = turnOf([a, b], lat, undefined, dayNumber("2027-01-15")), next = turnOf([a, b], lat, undefined, open + 330)
    for (let day = open; turnOf([a, b], lat, undefined, day) === open; day += 9) for (const later of [0, 5, 100, 200]) expect(turnOf([a, b], lat, day, day + later), `${name} ${a}-${b} done ${isoDay(day)}, ${later} days later`).toBe(next)
  }
})

test("faded flowers: again after two weeks, as long as it flowers", () => {
  expect(turn([6, 9], undefined, "2027-07-10", 14)).toBe("2027-06-01")
  expect(turn([6, 9], "2027-07-01", "2027-07-10", 14)).toBe("2027-07-15")
  expect(turn([6, 9], "2027-09-25", "2027-09-28", 14)).toBe("2028-06-01")
})

test("a plant without a page has no jobs, and the soil of its type", () => {
  expect(jobsOf({ species: "Nomen nescio", type: "tropical", wild: null })).toEqual({})
  expect([["tropical", null], ["orchid", null], ["succulent", null], ["herb", null], [null, "Dionaea muscipula"], ["shrub", "Camellia japonica"]].map(([type, species]) => mixOf({ type: type as "herb", species: species!, wild: null })))
    .toEqual([["house"], ["bark"], ["cactus"], ["plain"], ["bog"], ["acid"]])
})
