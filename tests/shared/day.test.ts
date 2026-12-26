import { expect, test } from "vitest"
import { due, localTime } from "../../shared/day.ts"

const at = (iso: string) => localTime(new Date(iso), "Europe/Rome")

test("the day and the minutes since midnight, where the home is", () => {
  expect(at("2027-04-13T16:30:00Z")).toEqual({ day: "2027-04-13", minutes: 18 * 60 + 30 })
  expect(at("2027-04-13T22:00:00Z")).toEqual({ day: "2027-04-14", minutes: 0 })
  expect(at("2027-01-13T23:30:00Z")).toEqual({ day: "2027-01-14", minutes: 30 })
  expect(localTime(new Date("2027-04-13T16:30:00Z"), "Asia/Tokyo")).toEqual({ day: "2027-04-14", minutes: 90 })
})

test("due from the chosen time until midnight, once a day", () => {
  const member = { remind_at: "18:30", reminded: null }
  expect(due(member, at("2027-04-13T16:00:00Z"))).toBe(false)
  expect(due(member, at("2027-04-13T16:30:00Z"))).toBe(true)
  expect(due(member, at("2027-04-13T21:30:00Z"))).toBe(true)
  expect(due({ ...member, reminded: "2027-04-13" }, at("2027-04-13T21:30:00Z"))).toBe(false)
  expect(due({ ...member, reminded: "2027-04-12" }, at("2027-04-13T21:30:00Z"))).toBe(true)
  expect(due({ remind_at: "", reminded: null }, at("2027-04-13T21:30:00Z"))).toBe(false)
})

// On 28 March 2:30 does not exist, on 31 October it comes twice.
test.each(["2027-03-28", "2027-10-31", "2027-04-13"])("%s, whatever the clocks do: one reminder", (day) => {
  for (const remind_at of ["00:00", "02:00", "02:30", "03:00", "18:30", "23:30"]) {
    let reminded: string | null = null, times = 0
    for (let t = Date.parse(`${day}T00:00:00Z`) - 3 * 3_600_000; t < Date.parse(`${day}T00:00:00Z`) + 27 * 3_600_000; t += 30 * 60_000) {
      const now = localTime(new Date(t), "Europe/Rome")
      if (now.day === day && due({ remind_at, reminded }, now)) { reminded = now.day; times++ }
    }
    expect(times, remind_at).toBe(1)
  }
})
