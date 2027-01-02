// The warnings of the weather hour by hour, and of new plants, as rows of Today.
import type { Locator, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { clock } from "../../shared/day.ts"
import { add, button, type House, look, openHouse, sent, tell, town } from "./house.ts"

const H = 3_600_000, DAY = 24 * H, rome = clock("Europe/Rome"), midnight = rome.start(rome.day(Date.now()))
/** An hour of today at home, whatever the time now: from 23 to 8 some rows wait for the light. */
const at = (h: number) => midnight + h * H
const balcony = crypto.randomUUID(), roof = crypto.randomUUID(), ids: Record<string, string> = {}
const plant = (name: string, more: object = {}) => add("plant", { name, pot: "medium", place: balcony, type: "herb", ...more }, (ids[name] = crypto.randomUUID()))
const had = (name: string, days: number) => add("answer", { plant: ids[name], kind: "watered", at: at(9) - days * DAY })
let house: House, elena: Page, bruno: Page
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page; bruno = (await house.person("Bruno", { kind: "iphone" })).page
  await tell(elena, add("place", { name: "Balcone", kind: "balcony", rain: 1, position: 1 }, balcony), add("place", { name: "Tettoia", kind: "balcony", rain: 0, position: 2 }, roof), plant("Basilico"), plant("Olivo", { type: "tree" }), plant("Salvia", { place: roof }))
  await tell(elena, had("Basilico", 1), had("Olivo", 1), had("Salvia", 1))
}, 60_000)
afterAll(async () => { await house?.close() })

const row = (p: Page, title: string | RegExp): Locator => p.locator(".row").filter({ has: p.locator("b", { hasText: title }) })
/** The weather of the next hours, and each phone opened at that hour of today. */
async function open(h: number, hours: House["hours"], ...pages: Page[]): Promise<void> {
  house.hours = hours!
  await town(elena)
  for (const p of pages) { await p.clock.setSystemTime(at(h)); await p.goto("/"); await look(p) }
}
/** What begins at one hour of today and ends before another. */
const between = (a: number, b: number, is: object) => (t: number) => (t >= at(a) && t < at(b) ? is : {})

test("frost by day is said with its own word", async () => {
  await open(8, between(15, 16, { t: -1 }), elena)
  await row(elena, /^Oggi -1\s?°C$/).getByText("Porta dentro o copri: Basilico").waitFor()
  await elena.getByRole("link", { name: "Meteo di Open-Meteo.com" }).waitFor()
})

test("hail names the plants that are not under cover, and done is for everyone", async () => {
  // less than 12 hours after midnight: the server takes no answer of later than its own time, and it may be night there
  await open(9, between(11, 12, { code: 96 }), elena, bruno)
  for (const p of [elena, bruno]) await row(p, "Oggi forse grandina").getByText("Porta al riparo o copri: Basilico e Olivo").waitFor()
  await button(elena, "Fatto, Oggi forse grandina").click()
  await expect.poll(() => row(elena, /grandina/).count()).toBe(0)
  await sent(elena); await look(bruno)
  await expect.poll(() => row(bruno, /grandina/).count()).toBe(0)
})

test("wind: how strong and when, and done for the whole storm", async () => {
  await open(12, between(19, 22, { gust: 70 }), elena)
  await row(elena, /^Stasera vento a 70\s?km\/h$/).getByText("Metti al riparo i vasi alti e quelli appesi").waitFor()
  await button(elena, (await row(elena, /vento/).getByRole("button").getAttribute("aria-label"))!).click()
  await expect.poll(() => row(elena, /vento/).count()).toBe(0)
})

test("snow waits for the light, and while it falls has no 'Done'", async () => {
  const night = between(1, 6, { snow: 2 })
  await open(6.5, night, elena)
  await elena.getByRole("heading", { name: "Oggi", exact: true }).waitFor()
  expect(await row(elena, /nevica/i).count()).toBe(0)
  await open(9, night, elena)
  await row(elena, "Stanotte ha nevicato").getByText("Togli la neve dai rami, piano").waitFor()
  await open(9, between(1, 12, { snow: 2 }), elena)
  await row(elena, "Nevica").getByText("Quando smette, togli la neve dai rami, piano").waitFor()
  expect(await row(elena, "Nevica").getByRole("button").count()).toBe(0)
  await open(9, night, elena)
  await button(elena, "Fatto, Stanotte ha nevicato").click()
  await expect.poll(() => row(elena, /nevicato/).count()).toBe(0)
})

test("when the rain begins, and the saucers once it is over", async () => {
  await open(9, between(1, 6, { rain: 7 }), elena)
  await row(elena, "Stanotte ha piovuto forte").getByText("Svuota i sottovasi: Basilico e Olivo").waitFor()
  await open(5, between(1, 4, { rain: 11 }), elena)
  await elena.getByRole("heading", { name: "Oggi", exact: true }).waitFor()
  expect(await row(elena, /piovuto/).count()).toBe(0)
})

test("a storm that could do harm, the day after", async () => {
  await open(9, between(-4, -2, { code: 99 }), elena)
  await row(elena, "Ieri temporale").getByText("Guarda foglie, rami e vasi").waitFor()
})

test("the blight leads to the signs of that plant", async () => {
  await tell(elena, plant("Pomodoro", { type: "fruitveg", species: "Solanum lycopersicum", pot: "ground" })); await tell(elena, had("Pomodoro", 1))
  const damp = (t: number) => (t >= at(-48) && t < at(0) ? { t: 15, wet: 95 } : {})
  await open(12, damp, elena, bruno)
  await row(elena, "Tempo da peronospora").getByText("Guarda le foglie: Pomodoro").waitFor()
  await button(elena, "Trovata, Tempo da peronospora").click()
  await elena.waitForURL(`**/today/${ids.Pomodoro}/help`)
  // found is looked at as well
  await sent(elena); await look(bruno)
  await expect.poll(() => row(bruno, /peronospora/).count()).toBe(0)
})

test("a new plant after three weeks: nothing found, or on which one", async () => {
  await tell(elena, plant("Alloro", { type: "shrub" }), plant("Menta", { place: null }), plant("Potos", { place: null, type: "climber" })); await tell(elena, had("Alloro", 60), had("Menta", 22))
  await open(12, () => ({}), elena)
  await row(elena, "Guarda la pianta nuova").getByText("Menta è qui da tre settimane: se ha insetti, ora si vedono").waitFor()
  await tell(elena, had("Potos", 23)); await look(elena)
  await row(elena, "Guarda le piante nuove").getByText("Menta e Potos sono qui da tre settimane: se hanno insetti, ora si vedono").waitFor()
  await button(elena, "Trovati, Guarda le piante nuove").click()
  await elena.getByRole("dialog").getByRole("button", { name: "Potos" }).click()
  await elena.waitForURL(`**/today/${ids.Potos}/help?part=insects`)
  await elena.goto("/"); await elena.getByRole("heading", { name: "Oggi", exact: true }).waitFor()
  expect(await row(elena, /nuov/).count()).toBe(0)
})
