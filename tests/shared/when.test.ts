import { expect, test, vi } from "vitest"
import { clock, dayNumber } from "../../shared/day.ts"
import { LANGS } from "../../shared/langs.ts"
import { forms } from "../../src/count.ts"
import { dates, first } from "../../src/when.ts"
import type { Words } from "../../src/words/index.ts"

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

test("a day to come: near ones by name, then the weekday, then the date", () => {
  const on = (lang: string, day: string) => dates(lang).on(dayNumber(day), dayNumber("2027-04-13"))
  expect(on("it", "2027-04-13")).toEqual(["oggi", "near"])
  expect(on("it", "2027-04-14")).toEqual(["domani", "near"])
  expect(on("it", "2027-04-18")).toEqual(["domenica", "week"])
  expect(on("it", "2027-04-20")).toEqual(["20 aprile", "date"])
  expect(on("en", "2027-04-30")).toEqual(["April 30", "date"])
  expect(on("it", "2027-04-16")[0]).toBe("venerdì")
})

test("a day is the one at home, wherever the phone is", () => {
  const at = Date.parse("2027-04-13T22:30:00Z"), rome = dates("it", clock("Europe/Rome").day), london = dates("it", clock("Europe/London").day)
  expect(rome.ago(at, at + 8 * 3_600_000)).toBe("oggi")
  expect(london.ago(at, at + 8 * 3_600_000)).toBe("ieri")
  expect(rome.day(at - 5 * 86_400_000, at)).toBe("Venerdì 9 aprile")
})

test("numbers of days, differences and degrees", () => {
  const it = dates("it"), en = dates("en")
  expect([it.days(1), it.days(4), en.days(1), it.more(-1), it.more(2)]).toEqual(["1 giorno", "4 giorni", "1 day", "-1 giorno", "+2 giorni"])
  expect([it.degrees(3.6), it.degrees(-0.4), it.degrees(-2)].map((d) => d.replace(/\s/g, ""))).toEqual(["4°C", "0°C", "-2°C"])
  expect(it.short(dayNumber("2027-04-09"))).toEqual(["ven", "9"])
  expect(dates("ja").short(dayNumber("2027-04-09"))).toEqual(["金", "9日"])
})

test("the first of the month has its own form in French and in Brazil", () => {
  const today = dayNumber("2027-04-13"), on = (lang: string, day: string) => dates(lang).on(dayNumber(day), today)[0]
  expect([on("fr", "2027-05-01"), on("fr", "2027-05-11"), on("fr", "2027-05-21")]).toEqual(["1er mai", "11 mai", "21 mai"])
  expect([on("pt-BR", "2027-05-01"), on("pt-BR", "2027-05-31"), on("it", "2027-05-01")]).toEqual(["1º de maio", "31 de maio", "1 maggio"])
  expect(dates("fr").day(new Date("2027-05-01T08:00").getTime(), new Date("2027-05-13T08:00").getTime())).toBe("Samedi 1er mai")
  expect(dates("fr").short(dayNumber("2027-05-01"))[1]).toBe("1")
})

test("one o'clock is singular in Spanish and Portuguese", async () => {
  for (const [lang, one, two] of [["es", "la 1:00", "las 2:00"], ["pt-BR", "da 01:00", "das 02:00"]] as const) {
    const w = (await import(`../../src/words/${lang}.ts`) as { default: Words }).default
    expect(w.limit(one.split(" ")[1]!)).toContain(one)
    expect(w.limit(two.split(" ")[1]!)).toContain(two)
    expect(w.limit("13:00")).toMatch(/(las|das) 13:00/)
  }
})

test("every language can say on which day to check", async () => {
  for (const lang of LANGS) {
    const w = (await import(`../../src/words/${lang}.ts`) as { default: Words }).default, { on } = dates(lang), today = dayNumber("2027-04-13")
    const said = [0, 1, 5, 17].map((n) => w.checkOn(...on(today + n, today)))
    expect(new Set(said).size, said.join(" | ")).toBe(4)
    for (const s of said) expect(s, lang).toMatch(/^[\p{Lu}\p{Lo}\d]/u)
  }
})

test("from one month to another, also over the end of the year", () => {
  const said = (lang: string, from: number, to: number) => dates(lang).months([from, to]).replace(/[\s\u2009\u202f]*[–-][\s\u2009\u202f]*/u, "–")
  expect(said("it", 3, 9)).toBe("Marzo–settembre")
  expect(said("it", 9, 3)).toBe("Settembre–marzo")
  expect(said("en", 6, 6)).toBe("June")
  expect(said("de", 3, 10)).toBe("März–Oktober")
  expect(said("ru", 4, 9)).toBe("Апрель–сентябрь")
  expect(said("pl", 9, 4)).toBe("Wrzesień–kwiecień")
  expect(dates("ja").months([3, 9])).toMatch(/^3月.9月$/u)
  expect(dates("ja").months([9, 3])).toMatch(/^9月 ?– ?3月$/u)
  for (const lang of LANGS) for (const m of [[3, 9], [9, 3], [6, 6]] as const) expect(dates(lang).months(m), lang).not.toMatch(/20\d\d/)
})

test("what writes days and numbers is made when it is needed: the server has little time, every half hour", () => {
  const made = (["DateTimeFormat", "NumberFormat", "RelativeTimeFormat"] as const).map((what) => vi.spyOn(Intl, what)), count = () => made.map((m) => m.mock.calls.length)
  const { degrees } = dates("it")
  expect(count()).toEqual([0, 0, 0])
  degrees(3); degrees(4)
  expect(count()).toEqual([0, 1, 0])
  vi.restoreAllMocks()
})

test("a number stays on the line of its unit, in every language", () => {
  for (const lang of LANGS) { const is = dates(lang); for (const s of [is.degrees(-12), is.speed(110), is.rain(14)]) expect(s, lang).not.toMatch(/[ \u2009]/) }
})
