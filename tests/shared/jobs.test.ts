// When it is time for a job of the year, and when again.
import { expect, test } from "vitest"
import { dayNumber, isoDay } from "../../shared/day.ts"
import { jobsOf, mixOf, turnOf } from "../../shared/jobs.ts"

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
