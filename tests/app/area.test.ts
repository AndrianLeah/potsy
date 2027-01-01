// Where the home is, what the sky does there, and when each person wants to hear of it.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, type House, look, openHouse, sent, tell } from "./house.ts"

let house: House, elena: Page, bruno: Page
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page; bruno = (await house.person("Bruno", { kind: "iphone" })).page
  await tell(elena, add("plant", { name: "Basilico", pot: "small" })); await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })
const fact = (p: Page, label: string) => p.locator(".fact").filter({ has: p.getByText(label, { exact: true }) })

test("Today asks where the home is; a town is looked up and chosen, and the other phone knows", async () => {
  await elena.getByRole("link", { name: "In che zona siete?" }).click()
  await elena.waitForURL("**/area")
  const field = elena.getByLabel("Città o paese")
  await field.fill("Xyz"); await field.press("Enter")
  await elena.getByText("Nessun posto con questo nome").waitFor()
  house.sky[0] = { tmin: 6.4, tmax: 19, rain: 0 }; house.sky[1] = { tmin: 4, tmax: 17, rain: 5 }
  await field.fill("Milano"); await field.press("Enter")
  await elena.getByRole("button", { name: "Milano Marittima Emilia-Romagna, Italia" }).waitFor()
  await elena.getByRole("button", { name: "Milano Lombardia, Italia" }).click()
  await elena.getByRole("heading", { name: "Milano" }).waitFor()
  await fact(elena, "Oggi").getByText(/^6 \/ 19\s?°C$/).waitFor()
  await fact(elena, "Domani").getByText(/^4 \/ 17\s?°C, 5\s?mm$/).waitFor()
  await elena.getByRole("link", { name: "Meteo di Open-Meteo.com" }).waitFor()
  await look(bruno)
  await bruno.goto("/home")
  await bruno.getByRole("link", { name: "Zona e acqua Milano" }).waitFor()
  await elena.goto("/")
  await elena.getByText("Basilico").waitFor()
  expect(await elena.getByText("In che zona siete?").count()).toBe(0)
})

test("without a network it says so, and keeps the town there was", async () => {
  const { page, context } = await house.person("Marta")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.goto("/area")
  await page.getByRole("heading", { name: "Milano" }).waitFor()
  await page.getByLabel("Città o paese").fill("Torino"); await page.keyboard.press("Enter")
  await page.getByRole("alert").getByText("Non c'è rete. Riprova quando torna.").waitFor()
  await context.close()
})

test("a young person sees the area and cannot change it", async () => {
  const { page } = await house.person("Paolo", { role: "young" })
  await page.goto("/area")
  await page.getByRole("heading", { name: "Milano" }).waitFor()
  await page.getByText("La può cambiare un adulto").waitFor()
  expect(await page.getByRole("textbox").count()).toBe(0)
})

test("each person chooses the hour and which messages, without a network too", async () => {
  const { page, context } = await house.person("Sara")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.goto("/settings")
  const daily = page.getByRole("switch", { name: "Un avviso al giorno, se serve" }), cold = page.getByRole("switch", { name: "Gelo, caldo, grandine e vento" }), hour = page.getByLabel("Ora")
  expect([await daily.getAttribute("aria-checked"), await cold.getAttribute("aria-checked"), await hour.inputValue()]).toEqual(["true", "true", "18:30"])
  await context.setOffline(true)
  await hour.selectOption({ label: "08:00" })
  await cold.click()
  await page.goto("/settings")
  expect([await cold.getAttribute("aria-checked"), await hour.inputValue()]).toEqual(["false", "08:00"])
  await context.setOffline(false)
  await sent(page)
  const mine = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { member: { name: string }[] } }).rows.member.find((m) => m.name === "Sara")
  expect(await mine()).toMatchObject({ remind: 1, remind_at: "08:00", cold: 0 })
  await daily.click()
  // no reminder, no hour to choose
  await expect.poll(() => hour.count()).toBe(0)
  await sent(page)
  expect(await mine()).toMatchObject({ remind: 0 })
  await context.close()
})
