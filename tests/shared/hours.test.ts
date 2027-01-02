// The hours of the weather, and the words for when they are.
import { expect, test } from "vitest"
import { clock, dayNumber } from "../../shared/day.ts"
import { dawn, hourAt, type Hours, hoursIn, isNight, momentOf, pastOf, readHours } from "../../shared/hours.ts"

const H = 3_600_000, c = clock("Europe/Rome"), D = dayNumber("2027-01-12"), at = (h: number) => c.start(D) + h * H
test("the word comes from the hour in which it begins", () => {
  for (const [from, now, is] of [[14, 14.5, "now"], [10, 8, "morning"], [15, 8, "noon"], [19, 15, "evening"], [23, 20, "night"], [26, 20, "night"], [33, 20, "tomorrow"], [5, 2, "night"], [9, 2, "morning"]] as const) expect(momentOf(at(from), at(now), c), `${from} at ${now}`).toBe(is)
})
test("what is over is named by when it ended", () => {
  for (const [end, now, is] of [[3, 9, "night"], [-0.5, 9, "night"], [-4, 9, "yesterday"], [10, 15, "morning"], [14, 20, "day"], [8, 9, "night"], [-1, 9, "yesterday"], [0, 9, "night"]] as const) expect(pastOf(at(end), at(now), c), `${end} at ${now}`).toBe(is)
})
test("the night goes from 23 to 8", () => { expect([22.9, 23, 31.9, 32].map((h) => isNight(at(h), c))).toEqual([false, true, true, false]) })
test("until 8 of the morning after the coming night, or after the one going on", () => { expect([2, 7.9, 8, 15, 23.5].map((h) => (dawn(at(h), c) - at(0)) / H)).toEqual([8, 8, 32, 32, 32]) })
test("on the days the clocks change, morning and night are where the clock says", () => {
  // 28 March 2027: from 2 to 3; 31 October: from 3 back to 2. Eight is at 6 and at 7 of Greenwich
  for (const [eight, day] of [["2027-03-28T06:00:00Z", "2027-03-28"], ["2027-10-31T07:00:00Z", "2027-10-31"], ["2027-03-27T07:00:00Z", "2027-03-27"]] as const) {
    const t = Date.parse(eight), is = dayNumber(day)
    expect([hourAt(t, c), hourAt(t - H / 2, c), isNight(t, c), isNight(t - 1, c)], day).toEqual([8, 7.5, false, true])
    expect([c.start(is, 8), dawn(t - 1, c)], day).toEqual([t, t])
    expect([isNight(t + 15 * H - 1, c), isNight(t + 15 * H, c), momentOf(t + 10 * H, t, c), momentOf(t + 10 * H - 1, t, c)], day).toEqual([false, true, "evening", "noon"])
    expect([pastOf(t, t + H, c), pastOf(t + 1, t + H, c)], day).toEqual(["night", "morning"])
  }
  // the evening before, until eight by the clock of the day after
  expect([dawn(Date.parse("2027-03-27T20:00:00Z"), c), dawn(Date.parse("2027-10-30T20:00:00Z"), c)]).toEqual(["2027-03-28T06:00:00Z", "2027-10-31T07:00:00Z"].map(Date.parse))
})
test("no hours, or broken ones, are none", () => { for (const x of [null, undefined, "", "{}", "[1]", "null", "7", '{"from":1}', '{"from":1,"t":[1],"code":[1],"gust":[1],"rain":[1],"snow":[1],"wet":1}']) expect(readHours(x)).toBeUndefined() })
test("those that touch a stretch of time, and none beyond what is known", () => {
  const row = [0, 1, 2, 3, 4], all = readHours(JSON.stringify({ from: at(0), t: row, code: row, gust: row, rain: row, snow: row, wet: row } satisfies Hours))!
  const t = (from: number, to: number) => hoursIn(all, at(from), at(to)).map((h) => h.t)
  expect([t(1, 3), t(1.5, 3.1), t(-9, 1), t(4, 40), t(9, 12)]).toEqual([[1, 2], [1, 2, 3], [0], [4], []])
  expect(hoursIn(all, at(2), at(3))[0]).toEqual({ at: at(2), t: 2, code: 2, gust: 2, rain: 2, snow: 2, wet: 2 })
})
