// A look under the leaves every two weeks: done, taken back, or insects found and on which plant.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Home } from "../../shared/types.ts"
import { add, type House, look, openHouse, sent, tell } from "./house.ts"

const DAY = 86_400_000, may = (year: number) => Date.UTC(year, 4, 12, 8), year = new Date().getUTCFullYear(), NOW = may(year) < Date.now() ? may(year) : may(year - 1), iso = (at: number) => new Date(at).toISOString().slice(0, 10)
let house: House, elena: Page, ugo: Page
const mint = crypto.randomUUID(), fig = crypto.randomUUID()
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page; ugo = (await house.person("Ugo", { role: "young" })).page
  await tell(elena, add("plant", { name: "Menta", pot: "small", type: "herb" }, mint), add("plant", { name: "Ficus", pot: "medium", type: "tropical" }, fig))
  await tell(elena, add("answer", { plant: mint, kind: "watered", at: NOW - 13 * DAY }), add("answer", { plant: fig, kind: "watered", at: NOW - DAY }))
  for (const p of [elena, ugo]) { await p.clock.setSystemTime(NOW); await look(p); await p.goto("/") }
}, 60_000)
afterAll(async () => { await house?.close() })
const row = (page: Page, title: string) => page.locator(".row").filter({ has: page.getByText(title, { exact: true }) })
const today = async (page: Page, at: number) => { await page.clock.setSystemTime(at); await page.goto("/"); await page.locator(".act button").first().waitFor(); await page.waitForTimeout(600) }
const home = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { home: Home[] } }).rows.home[0]!

test("two weeks after the first thing noted, then two weeks after each look; a young person can do it too", async () => {
  await today(ugo, NOW); expect(await row(ugo, "Guarda sotto le foglie").count()).toBe(0)
  await today(ugo, NOW + DAY)
  await row(ugo, "Guarda sotto le foglie").getByRole("button", { name: "Fatto" }).click()
  await row(ugo, "Piante controllate").waitFor(); await sent(ugo); expect((await home()).looked).toBe(iso(NOW + DAY))
  await ugo.waitForTimeout(600); await row(ugo, "Piante controllate").getByRole("button", { name: "Annulla" }).click()
  await row(ugo, "Guarda sotto le foglie").waitFor(); await sent(ugo); expect((await home()).looked).toBeNull()
  await ugo.waitForTimeout(600); await row(ugo, "Guarda sotto le foglie").getByRole("button", { name: "Fatto" }).click(); await sent(ugo)
  await today(ugo, NOW + 14 * DAY); expect(await row(ugo, "Guarda sotto le foglie").count()).toBe(0)
  await today(ugo, NOW + 15 * DAY); await row(ugo, "Guarda sotto le foglie").waitFor()
})

test("insects found: on which plant, and straight to what they look like", async () => {
  await elena.clock.setSystemTime(NOW + 15 * DAY); await elena.goto("/month"); await elena.waitForTimeout(600)
  await row(elena, "Guarda sotto le foglie").getByRole("button", { name: "Trovati" }).click()
  await elena.getByRole("dialog", { name: "Su quale pianta?" }).getByText("Ficus").click()
  await elena.waitForURL(`**/today/${fig}/help?part=insects`); await elena.getByRole("heading", { name: "Che cosa vedi?" }).waitFor()
  // the insects come first
  expect(await elena.getByRole("heading", { level: 2 }).first().textContent()).toBe("Insetti")
  await sent(elena); expect((await home()).looked).toBe(iso(NOW + 15 * DAY))
})
