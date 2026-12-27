// When a pot is too small: a row on the plant's page, how to look, and the answer that can be taken back.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Answer, Plant } from "../../shared/types.ts"
import { add, button, type House, look, openHouse, sent, tell } from "./house.ts"

// a day of the last April: the server takes no answer from days to come
const DAY = 86_400_000, april = (year: number) => Date.UTC(year, 3, 20, 8), year = new Date().getUTCFullYear(), NOW = april(year) < Date.now() ? april(year) : april(year - 1)
let house: House, elena: Page
const ids: Record<string, string> = {}
const plant = (name: string, more: Partial<Plant> = {}) => add("plant", { name, pot: "small", type: "tropical", ...more }, (ids[name] = crypto.randomUUID()))
const said = (name: string, kind: Answer["kind"], days: number, note?: string) => add("answer", { plant: ids[name], kind, at: NOW - days * DAY, ...(note && { note }) })
/** Slowly for a long time, then much faster. */
const sooner = (name: string) => Array.from({ length: 18 }, (_, i) => said(name, "watered", i < 9 ? 3 + i * 3 : 27 + (i - 8) * 11))
/** Often for a long time, then it was still moist after ten days. */
const later = (name: string) => [...Array.from({ length: 10 }, (_, i) => said(name, "watered", 170 + i * 4)), ...Array.from({ length: 12 }, (_, i) => [said(name, "watered", 1 + i * 14), said(name, "moist", 5 + i * 14)]).flat()]
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await tell(elena, plant("Ficus"), plant("Calatea"), plant("Azalea", { species: "Rhododendron simsii", type: "shrub", pot: "medium" }), plant("Menta", { type: "herb", pot: "bed" }), plant("Nuova"), plant("Bosso", { type: "shrub", pot: "ground" }), plant("Orchidea", { species: "Phalaenopsis", type: "orchid" }), plant("Echeveria", { species: "Echeveria elegans", type: "succulent" }))
  await tell(elena, ...sooner("Ficus"), ...sooner("Menta"), ...later("Bosso"), ...["Orchidea", "Echeveria"].flatMap((name) => [said(name, "watered", 400), said(name, "watered", 2)]), said("Calatea", "watered", 400), said("Calatea", "watered", 3), said("Azalea", "watered", 400), said("Azalea", "watered", 1), said("Nuova", "watered", 5))
  await elena.context().clock.setSystemTime(NOW)
  await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

const open = async (name: string) => { await elena.goto(`/plant/${ids[name]}`); await elena.getByRole("heading", { name: "Cura" }).waitFor(); await elena.waitForTimeout(600) }
const row = (title: string) => elena.locator(".row").filter({ has: elena.getByText(title, { exact: true }) })
const rows = async () => { const r = (await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { answer: Answer[]; plant: Plant[] } }; return r.rows }
const pot = async (name: string) => (await rows()).plant.find((p) => p.id === ids[name])!.pot

test("a pot that dries sooner: how to look, the new size, and all of it taken back", async () => {
  await open("Ficus")
  await row("Asciuga prima").getByText(/^\d+ giorn[oi] invece di \d+\. Forse il vaso è piccolo$/).waitFor()
  await row("Asciuga prima").click()
  const sheet = elena.getByRole("dialog", { name: "Le basta il vaso?" })
  await sheet.getByText("Se le radici escono dai fori").waitFor()
  expect(await sheet.locator(".fact").allInnerTexts()).toEqual([expect.stringMatching(/^Terra\s+Terriccio per piante verdi$/), expect.stringMatching(/^Mesi\s+Marzo ?– ?agosto$/)])
  // one size more is already chosen
  expect(await sheet.getByRole("radio", { checked: true }).innerText()).toBe("Medio")
  await sheet.getByRole("button", { name: "Rinvasata" }).click()
  await row("Rinvasata").waitFor(); await sent(elena)
  expect(await pot("Ficus")).toBe("medium")
  expect((await rows()).answer.find((a) => a.kind === "repotted")).toMatchObject({ plant: ids.Ficus, note: "small.medium", undone: 0 })
  // watering is still to do: a new pot is not water
  await button(elena, "Annaffiata").waitFor()
  await elena.waitForTimeout(600)
  await row("Rinvasata").getByRole("button", { name: "Annulla" }).click()
  await row("Asciuga prima").waitFor(); await sent(elena)
  expect(await pot("Ficus")).toBe("small")
  expect((await rows()).answer.find((a) => a.kind === "repotted")).toMatchObject({ undone: 1 })
})

test("in spring the roots are looked at, and if it still fits nobody asks again", async () => {
  await open("Calatea")
  await row("Guarda il vaso").getByText("È la stagione giusta per vedere se le basta").waitFor()
  await row("Guarda il vaso").click()
  await elena.getByRole("dialog").getByRole("button", { name: "Ci sta ancora" }).click()
  await row("Ci sta ancora").getByRole("button", { name: "Annulla" }).waitFor(); await sent(elena)
  expect(await pot("Calatea")).toBe("small")
  await open("Calatea")
  expect(await row("Guarda il vaso").count() + await row("Ci sta ancora").count()).toBe(0)
})

test("an orchid by its bark and never in flower, a succulent stays dry at first; what grows in the ground has no pot to look at", async () => {
  const sheet = elena.getByRole("dialog", { name: "Le basta il vaso?" })
  await open("Orchidea"); await row("Guarda il vaso").click()
  await sheet.getByText("se la corteccia si sbriciola").waitFor(); await sheet.getByText("Se è in fiore, aspetta che i fiori siano passati.").waitFor()
  expect(await sheet.getByText("escono dai fori").count()).toBe(0)
  expect(await sheet.locator(".fact").last().innerText()).toMatch(/^Mesi\s+Marzo ?– ?maggio$/)
  await open("Echeveria"); await row("Guarda il vaso").click()
  await sheet.getByText("aspetta qualche giorno a bagnarla").waitFor()
  expect(await sheet.getByText("bagnala bene").count() + await sheet.getByText("Se è in fiore").count()).toBe(0)
  await open("Bosso"); await row("Asciuga più tardi").getByText(/^\d+ giorn[oi] invece di \d+/).waitFor()
  expect(await row("Asciuga più tardi").locator("button").count()).toBe(0)
})

test("each with its own soil; not in a raised bed, nor a plant of these days", async () => {
  await open("Azalea"); await row("Guarda il vaso").click()
  await elena.getByRole("dialog").getByText("Terriccio per acidofile").waitFor()
  // it may stay in one as large as before
  await elena.getByRole("dialog").getByRole("radio", { name: "Medio" }).click(); await elena.getByRole("dialog").getByRole("button", { name: "Rinvasata" }).click()
  await row("Rinvasata").waitFor(); await sent(elena)
  expect(await pot("Azalea")).toBe("medium")
  for (const name of ["Menta", "Nuova"]) { await open(name); expect(await row("Asciuga prima").count() + await row("Guarda il vaso").count(), name).toBe(0) }
})
