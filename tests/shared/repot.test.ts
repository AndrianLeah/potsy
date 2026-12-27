// When a pot is too small: from how it dries, and from the years in it.
import { expect, test } from "vitest"
import { baseOf } from "../../shared/base.ts"
import { season } from "../../shared/care.ts"
import { dayNumber, isoDay } from "../../shared/day.ts"
import { askOf, replay } from "../../shared/pot.ts"
import { largerPot, repotting } from "../../shared/repot.ts"
import { sky } from "../../shared/sky.ts"
import type { Answer, Place, Plant } from "../../shared/types.ts"

const plant = (p: Partial<Plant> = {}): Plant => ({ id: "a", rev: 1, name: "Pianta", type: "tropical", species: null, wild: null, place: "p", pot: "medium", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
const NORTH = 45, SOUTH = -34, D = 86_400_000, dayOf = (at: number) => Math.floor(at / D)
const said = (kind: Answer["kind"], day: string, note: string | null = null): Answer => ({ id: `${kind}${day}`, rev: 1, plant: "a", member: "e", kind, at: dayNumber(day) * D + 10 * 3_600_000, undone: 0, note })
/** The latest first, as the screens keep them. */
const ask = (p: Partial<Plant>, answers: Answer[], today: string, past: number[] = [], lat: number | null = NORTH) => {
  const is = repotting(plant(p), [...answers].sort((a, b) => b.at - a.at), past, lat, dayOf, dayNumber(today))
  return is && [isoDay(is.day), is.why]
}
/** After the four in which the app learns the pot, ten waterings: the last ones much sooner than the first. */
const SOONER = [0, 0, 0, 0, 0, 0, 0, 0, -0.1, -0.2, -0.3, -0.5, -0.6, -0.7]

test("the time of the year for a job: since when it is open, or when it opens", () => {
  const at = (months: [number, number], from: string, today: string, lat: number | null = NORTH) => isoDay(season(months, lat, dayNumber(from), dayNumber(today)))
  expect(at([3, 5], "2026-01-10", "2027-01-10")).toBe("2027-03-01")
  // open since it began, or since the day it was free to begin
  expect(at([3, 5], "2026-01-10", "2027-04-10")).toBe("2027-03-01")
  expect(at([3, 5], "2027-04-02", "2027-04-10")).toBe("2027-04-02")
  // free only after this one is over
  expect(at([3, 5], "2027-06-20", "2027-04-10")).toBe("2028-03-01")
  expect(at([3, 5], "2026-01-10", "2027-06-01")).toBe("2028-03-01")
  // over the end of the year
  expect(at([11, 1], "2026-01-10", "2027-01-10")).toBe("2026-11-01")
  expect(at([11, 1], "2026-01-10", "2026-12-10")).toBe("2026-11-01")
  expect(at([11, 1], "2026-01-10", "2026-02-10")).toBe("2026-11-01")
  // the other half of the world
  expect(at([3, 5], "2026-01-10", "2027-01-10", SOUTH)).toBe("2027-09-01")
  expect(at([6, 8], "2026-01-10", "2027-01-10", SOUTH)).toBe("2026-12-01")
  expect(at([3, 5], "2027-01-10", "2027-01-10", null)).toBe("2027-03-01")
})

test("a pot that dries much sooner than it used to: now while it grows, else in March", () => {
  const w = [said("watered", "2027-05-02")]
  expect(ask({}, w, "2027-05-04", SOONER)).toEqual(["2027-05-02", "dries"])
  expect(ask({}, [said("watered", "2027-10-02")], "2027-10-04", SOONER)).toEqual(["2028-03-01", "dries"])
  // also those the calendar never asks
  expect(ask({ type: "herb" }, w, "2027-05-04", SOONER)).toEqual(["2027-05-02", "dries"])
  expect(ask({ type: "herb" }, w, "2027-05-04")).toBeUndefined()
  // it goes on like that, and nobody has looked yet: the day it began does not move
  expect(ask({}, [said("watered", "2027-05-08"), said("watered", "2027-05-05"), ...w], "2027-05-09", [...SOONER, -0.8, -0.8])).toEqual(["2027-05-02", "dries"])
  expect(ask({}, w, "2027-05-04", [...SOONER, ...Array<number>(12).fill(-0.8)])![1]).toBe("dries")
  // almost as it was again
  expect(ask({}, w, "2027-05-04", [...SOONER, ...Array<number>(12).fill(-0.1)])![1]).not.toBe("dries")
  // later than it used to is another matter
  expect(ask({}, w, "2027-05-04", SOONER.map((x) => -x))![1]).not.toBe("dries")
})

test("after the years its source gives, or three, in spring", () => {
  const was = [said("repotted", "2025-04-20"), said("watered", "2025-04-22")]
  expect(ask({}, was, "2025-06-01")).toEqual(["2028-03-01", "time"])
  // the violet's page says two to three, the gardenia's every spring
  expect(ask({ species: "Gardenia jasminoides", type: "shrub" }, was, "2025-06-01")).toEqual(["2026-03-01", "time"])
  expect(ask({ species: "Clivia miniata" }, was, "2025-06-01")).toEqual(["2029-03-01", "time"])
  // passed without being done: it is not lost
  expect(ask({}, was, "2028-05-20")).toEqual(["2028-03-01", "time"])
  expect(ask({}, was, "2028-06-20")).toEqual(["2029-03-01", "time"])
  expect(ask({}, was, "2025-06-01", [], SOUTH)).toEqual(["2028-09-01", "time"])
})

test("nobody knows since when: its roots are looked at in the first spring, not in its first weeks", () => {
  expect(ask({}, [said("watered", "2026-12-26")], "2026-12-27")).toEqual(["2027-03-01", "unknown"])
  expect(ask({}, [said("watered", "2027-04-10")], "2027-04-12")).toEqual(["2028-03-01", "unknown"])
  expect(ask({}, [said("watered", "2027-02-10")], "2027-04-20")).toEqual(["2027-04-11", "unknown"])
  // never answered: nothing to count from
  expect(ask({}, [], "2027-04-12")).toBeUndefined()
})

test("it still fits: nothing more until next spring, whatever it dries like", () => {
  const all = [said("watered", "2026-12-26"), said("fits", "2027-03-20")]
  expect(ask({}, all, "2027-03-21")).toEqual(["2028-03-01", "time"])
  expect(ask({}, [...all, said("watered", "2027-05-02")], "2027-05-04", SOONER)).toEqual(["2028-03-01", "time"])
  expect(ask({}, all, "2028-04-01", SOONER)![1]).toBe("dries")
  // not in August either, and from next spring on until someone looks again
  for (const day of ["2027-08-20", "2027-12-20"]) expect(ask({}, all, day, SOONER), day).toEqual(["2028-03-01", "time"])
  for (const day of ["2028-03-02", "2028-07-10"]) expect(ask({}, all, day, SOONER), day).toEqual(["2028-03-01", "dries"])
  expect(ask({ type: "herb" }, all, "2027-08-20", SOONER)).toBeUndefined()
})

test("one that was always quick is no pot that became small: the first waterings only teach the app how it dries", () => {
  const learning = [0, -0.2, -0.45, -0.7, -0.85, -0.95, ...Array<number>(12).fill(-1)]
  expect(ask({}, [said("watered", "2027-05-02")], "2027-05-04", learning)![1]).toBe("unknown")
})

test("never without soil, in the ground, in a raised bed, for a vegetable", () => {
  expect(ask({ species: "Tillandsia ionantha", type: "tropical" }, [said("watered", "2024-04-20")], "2027-04-01", SOONER)).toBeUndefined()
  const was = [said("watered", "2024-04-20")]
  for (const p of [{ pot: "ground" }, { pot: "bed" }, { type: "fruitveg" }, { type: "leafveg" }, { type: "rootveg" }] as Partial<Plant>[]) expect(ask(p, was, "2027-04-01", SOONER), JSON.stringify(p)).toBeUndefined()
  expect([largerPot("small"), largerPot("medium"), largerPot("large")]).toEqual(["medium", "large", "large"])
})

test("in a larger pot the app expects it to last longer at once, and what the small one taught stays true", () => {
  const HOME = { lat: 45.46, tz: "Europe/Rome" }, plain = sky(Array.from({ length: 120 }, (_, i) => ({ id: isoDay(dayNumber("2027-03-01") + i), rev: 1, et0: 3.5, rain: 0, radiation: 14, tmin: 12, tmax: 22 })), HOME)
  const place: Place = { id: "p", rev: 1, name: "Sala", kind: "room", faces: "E", sun: null, rain: 0, soil: null, position: 1, removed: 0 }
  const day = (n: number) => isoDay(dayNumber("2027-03-01") + n), waters = [0, 4, 8, 12, 16, 20].map((n) => said("watered", day(n)))
  const small = askOf(replay(waters, plant({ pot: "small" }), place, plain))
  const moved = askOf(replay([...waters, said("repotted", day(21), "small.medium")], plant({ pot: "medium" }), place, plain))
  const same = askOf(replay([...waters, said("repotted", day(21))], plant({ pot: "small" }), place, plain))
  const ratio = baseOf(plant({ pot: "medium" }), place).days / baseOf(plant({ pot: "small" }), place).days
  expect(moved / same).toBeCloseTo(ratio, 1)
  expect(moved).toBeGreaterThan(small * 1.2)
  // before the move it was read with the pot it stood in
  const before = replay(waters, plant({ pot: "small" }), place, plain), after = replay([...waters, said("repotted", day(21), "small.medium")], plant({ pot: "medium" }), place, plain)
  expect(after.learnt).toBe(before.learnt)
  // the water it gets after the move says nothing of either pot
  expect(replay([...waters, said("repotted", day(21), "small.medium"), said("watered", day(22))], plant({ pot: "medium" }), place, plain).learnt).toBe(before.learnt)
})
