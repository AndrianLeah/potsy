import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type House, inside, look, openHouse, sent, tab, tell, town } from "./house.ts"

const at = (iso: string) => Date.parse(`${iso}T10:00:00Z`)
/** Twelve days after the last frost of the pretend town, and in the past: the server takes no answer from the future. */
const TODAY = at("2026-04-01")
const garden = crypto.randomUUID(), balcony = crypto.randomUUID(), tomatoes = crypto.randomUUID()
let house: House, elena: Page, errors: string[]
beforeAll(async () => {
  house = await openHouse()
  const made = await house.person("Elena")
  elena = made.page; errors = made.errors
  await made.context.clock.setFixedTime(TODAY)
  await town(elena)
  await tell(elena, add("place", { name: "Orto", kind: "garden", position: 1 }, garden), add("place", { name: "Balcone", kind: "balcony", position: 2 }, balcony), add("place", { name: "Cucina", kind: "room", position: 3 }),
    add("plant", { name: "Pomodori", type: "fruitveg", species: "Solanum lycopersicum", place: balcony, pot: "small", amount: "12 piante" }, tomatoes), add("answer", { plant: tomatoes, kind: "sown", at: at("2026-02-20") }))
  // the server asks for the frost of the last years once it has the weather
  for (let i = 0; i < 20 && !house.asked.some((u) => u.hostname === "archive-api.open-meteo.com"); i++) await elena.waitForTimeout(200)
  await look(elena)
}, 60_000)
afterAll(async () => { expect(errors).toEqual([]); await house?.close() })

const row = (p: Page, title: string) => p.getByRole("link").filter({ has: p.getByText(title, { exact: true }) })
const heading = (p: Page, name: string) => p.getByRole("heading", { name, exact: true })

test("the area says when it usually stops freezing", async () => {
  await elena.goto("/area")
  await elena.getByText("Ultimo gelo, di solito").waitFor()
  await elena.getByText("20 marzo").waitFor()
})

test("a crop is sown in two taps, with how many there are, and says when it is ready", async () => {
  await elena.goto(`/place/${garden}`)
  await row(elena, "Cosa seminare").click()
  await heading(elena, "Cosa seminare").waitFor()
  await elena.getByText("Ultimo gelo, di solito, 20 marzo").waitFor()
  await elena.getByRole("button", { name: /^Carota Semi, fino al/ }).click()
  await elena.locator("dialog").getByText("Semi", { exact: true }).waitFor()
  await elena.getByLabel("Per esempio: 12 piante, 2 file").fill("2 file")
  await button(elena, "Seminata oggi").click()
  await heading(elena, "Coltura").waitFor()
  await elena.getByRole("button", { name: "Seminata 1 aprile" }).waitFor()
  await elena.goto(`/place/${garden}`)
  await elena.getByText("2 file, da poco al suo posto").waitFor()
})

test("the seedlings are planted out in one tap and a place, and that can be taken back", async () => {
  await elena.goto("/")
  await inside(elena)
  await row(elena, "Balcone").getByText("Da trapiantare: Pomodori").waitFor()
  await row(elena, "Balcone").click()
  await heading(elena, "Da fare").waitFor()
  await button(elena, "Piantata, Pomodori").click()
  // only the places outside
  expect(await elena.locator("dialog").getByText("Cucina").count()).toBe(0)
  await elena.locator("dialog").getByRole("button", { name: "Orto" }).click()
  await elena.getByRole("button", { name: "Annulla, Pomodori" }).waitFor()
  await elena.waitForTimeout(600)
  await button(elena, "Annulla, Pomodori").click()
  await button(elena, "Piantata, Pomodori").waitFor()
  await elena.waitForTimeout(600)
  await button(elena, "Piantata, Pomodori").click()
  await elena.locator("dialog").getByRole("button", { name: "Orto" }).click()
  await button(elena, "Annulla, Pomodori").waitFor()
  await elena.goto(`/place/${garden}`)
  await elena.getByText("12 piante, da poco al suo posto").waitFor()
  await tab(elena, "Oggi").click()
  await inside(elena)
  expect(await elena.getByText("Da trapiantare").count()).toBe(0)
})

test("the day of a sowing can be changed, and forgotten", async () => {
  await elena.goto(`/plant/${tomatoes}`)
  await elena.getByRole("button", { name: "Seminata 20 febbraio" }).click()
  await elena.getByLabel("Che giorno?").fill("2026-02-10")
  await button(elena, "Salva").click()
  await elena.getByRole("button", { name: "Seminata 10 febbraio" }).click()
  await button(elena, "Non lo so").click()
  await elena.getByRole("button", { name: "Seminata Non lo so" }).waitFor()
  await elena.getByRole("button", { name: "Piantata 1 aprile" }).waitFor()
})

test("picked, over, among the past ones, avoided by its family, and put back", async () => {
  await elena.goto(`/plant/${tomatoes}`)
  await button(elena, "Raccolta oggi").click()
  await elena.getByText("Oggi", { exact: true }).last().waitFor()
  await elena.waitForTimeout(600)
  await button(elena, "Coltura finita").click()
  await elena.getByText("Coltura finita, oggi").waitFor()
  await elena.goto("/plants")
  await elena.getByRole("heading").first().waitFor()
  expect(await row(elena, "Pomodori").count()).toBe(0)
  await elena.goto(`/place/${garden}`)
  await heading(elena, "Colture passate").waitFor()
  await elena.getByText("Dove c'erano Pomodori, per tre anni").waitFor()
  await elena.goto(`/place/${garden}/sow`)
  await elena.getByRole("button", { name: /^Peperon/ }).first().click()
  await elena.locator("dialog").getByText("Qui c'era già la stessa famiglia: Pomodori.").waitFor()
  await elena.goto(`/plant/${tomatoes}`)
  await button(elena, "Rimetti").click()
  await heading(elena, "Coltura").waitFor()
  await sent(elena)
})
