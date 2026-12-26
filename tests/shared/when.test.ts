import { expect, test } from "vitest"
import { forms } from "../../src/count.ts"
import { dates, first } from "../../src/when.ts"

test("each language counts in its own way", () => {
  const ru = forms("ru"), it = forms("it"), fr = forms("fr")
  expect([1, 2, 5, 11, 21, 22].map((n) => ru(n, "растение", "растения", "растений"))).toEqual(["растение", "растения", "растений", "растений", "растение", "растения"])
  expect([1, 2, 21].map((n) => it(n, "pianta", "piante"))).toEqual(["pianta", "piante", "piante"])
  expect([0, 1, 2, 1_000_000].map((n) => fr(n, "plante", "plantes"))).toEqual(["plante", "plante", "plantes", "plantes"])
})

test("days go by the calendar, not by hours", () => {
  const { ago } = dates("it"), at = (text: string) => new Date(text).getTime()
  expect(ago(at("2027-04-12T23:50"), at("2027-04-13T00:10"))).toBe("ieri")
  expect(ago(at("2027-04-13T00:10"), at("2027-04-13T23:50"))).toBe("oggi")
  expect(ago(at("2027-04-09T08:00"), at("2027-04-13T07:00"))).toBe("4 giorni fa")
  // the night the clocks go forward has 23 hours
  expect(ago(at("2027-03-27T12:00"), at("2027-03-29T11:30"))).toBe(ago(at("2027-04-10T12:00"), at("2027-04-12T11:30")))
  expect(ago(at("2027-01-13T12:00"), at("2027-04-13T12:00"))).toBe("90 giorni fa")
  // a phone whose clock is ahead must not speak of tomorrow
  expect(ago(at("2027-04-14T09:00"), at("2027-04-13T12:00"))).toBe("oggi")
})

test("the day and the hours, as each language writes them", () => {
  const april = new Date("2027-04-09T08:00").getTime(), later = new Date("2027-04-13T08:00").getTime()
  expect(dates("it").day(april, later)).toBe("Venerdì 9 aprile")
  expect(dates("en").day(april, later)).toMatch(/^Friday,? (9 April|April 9)$/)
  expect(dates("ja").day(april, later)).toContain("4月9日")
  expect(dates("it").day(later - 86_400_000, later)).toBe("Ieri")
  expect(dates("it").hours(6)).toBe("6 ore")
  expect(dates("en").hours(1)).toBe("1 hour")
  expect([first("élagage"), first("ıspanak"), first("🌿 menta"), first("")]).toEqual(["Élagage", "Ispanak", "🌿 menta", ""])
})
