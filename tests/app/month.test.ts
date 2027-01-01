// What there is to do this month for all the plants together, and through the year for each.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Answer, Plant } from "../../shared/types.ts"
import { add, type House, look, openHouse, sent, tab, tell } from "./house.ts"

// a day of the last April: the server takes no answer from days to come
const DAY = 86_400_000, april = (year: number) => Date.UTC(year, 3, 6, 8), year = new Date().getUTCFullYear(), NOW = april(year) < Date.now() ? april(year) : april(year - 1)
let house: House, elena: Page
const ids: Record<string, string> = {}, id = (name: string) => (ids[name] = crypto.randomUUID())
const plant = (name: string, at: string, more: Partial<Plant>) => add("plant", { name, place: ids[at]!, pot: "medium", ...more }, id(name))
const said = (name: string, kind: Answer["kind"], days: number) => add("answer", { plant: ids[name], kind, at: NOW - days * DAY })
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await tell(elena, add("place", { name: "Bagno", kind: "room", faces: "N", position: 1 }, id("Bagno")), add("place", { name: "Cucina", kind: "room", faces: "E", position: 2 }, id("Cucina")), add("place", { name: "Terrazzo", kind: "balcony", sun: 7, position: 3 }, id("Terrazzo")))
  await tell(elena, plant("Monstera", "Cucina", { species: "Monstera deliciosa", type: "climber" }), plant("Ficus", "Cucina", { species: "Ficus elastica", type: "tropical" }), plant("Calatea", "Bagno", { species: "Goeppertia makoyana", type: "tropical" }), plant("Salvia", "Terrazzo", { species: "Salvia officinalis", type: "mediterranean" }), plant("Menta", "Terrazzo", { species: "Mentha spicata", type: "herb", pot: "bed" }), plant("Filo di cuori", "Cucina", { species: "Ceropegia woodii", type: "climber" }))
  await tell(elena, said("Monstera", "watered", 400), said("Monstera", "watered", 2), said("Monstera", "repotted", 300), said("Ficus", "watered", 50), said("Ficus", "watered", 2), said("Calatea", "watered", 40), said("Calatea", "watered", 1), said("Salvia", "watered", 20), said("Salvia", "watered", 2), said("Menta", "watered", 1))
  await elena.clock.setSystemTime(NOW); await look(elena); await elena.goto("/")
}, 60_000)
afterAll(async () => { await house?.close() })
const group = (title: string) => elena.locator("section").filter({ has: elena.getByRole("heading", { name: title, exact: true }) })
const titles = async (title: string) => (await group(title).locator(".row .words").allInnerTexts()).map((s) => s.replace(/\n+/g, " | "))
const answers = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { answer: Answer[] } }).rows.answer
const month = async () => { await elena.goto("/month"); await elena.getByRole("heading", { name: "Questo mese" }).waitFor(); await elena.waitForTimeout(600) }

test("from the home page to the month: each job with the plants it is for", async () => {
  await tab(elena, "Casa").click()
  await elena.locator(".row", { hasText: "Questo mese" }).click(); await elena.waitForURL("**/month")
  await elena.locator(".lead", { hasText: "Aprile" }).waitFor()
  expect(await titles("Potatura")).toEqual(["Monstera | Accorcia i rami troppo lunghi, appena sopra una foglia o una gemma", "Salvia | Accorciala poco, mai fino al legno vecchio"])
  // what there is to do comes first, a row each; at any size
  for (const width of [390, 1180]) {
    await elena.setViewportSize({ width, height: 820 })
    expect((await elena.locator("main .row .words").allInnerTexts()).slice(0, 3).map((s) => s.replace(/\n+/g, " | "))).toEqual([expect.stringMatching(/^Guarda sotto le foglie/), "Pulisci le foglie | Calatea, Ficus e Monstera: un panno umido, sopra e sotto", expect.stringMatching(/^Cosa comprare/)])
  }
  await elena.setViewportSize({ width: 390, height: 844 })
  expect(await titles("Starebbero meglio altrove")).toEqual(["Calatea | Il posto giusto: Cucina, alla finestra"])
  expect(await group("Rinvaso").count()).toBe(0)
})

test("pruned, cleaned, and both taken back", async () => {
  await month()
  await group("Potatura").getByRole("button", { name: "Fatto, Monstera" }).click()
  await group("Potatura").getByRole("button", { name: "Annulla, Monstera" }).waitFor()
  expect(await titles("Potatura")).toEqual(["Monstera | Fatto", "Salvia | Accorciala poco, mai fino al legno vecchio"])
  await elena.waitForTimeout(600)
  const leaves = elena.locator(".row", { hasText: "Pulisci le foglie" })
  await leaves.getByRole("button", { name: "Fatto" }).click()
  await leaves.getByRole("button", { name: "Annulla" }).waitFor(); await sent(elena)
  const now = async (kind: string) => (await answers()).filter((a) => a.kind === kind && !a.undone).map((a) => a.plant).sort()
  expect(await now("pruned")).toEqual([ids.Monstera]); expect(await now("cleaned")).toEqual([ids.Monstera, ids.Ficus, ids.Calatea].sort())
  await elena.waitForTimeout(600)
  await leaves.getByRole("button", { name: "Annulla" }).click(); await elena.waitForTimeout(600)
  await group("Potatura").getByRole("button", { name: "Annulla, Monstera" }).click()
  await group("Potatura").getByRole("button", { name: "Fatto, Monstera" }).waitFor(); await sent(elena)
  expect([...await now("pruned"), ...await now("cleaned")]).toEqual([])
})

test("through the year with one plant", async () => {
  await elena.goto(`/plant/${ids.Monstera}`); await elena.locator(".row", { hasText: "Durante l'anno" }).click(); await elena.waitForURL("**/year")
  expect(await group("Potatura").locator("p").innerText()).toMatch(/^Marzo ?– ?maggio\s+Accorcia i rami troppo lunghi, appena sopra una foglia o una gemma\. Usa i guanti: la sua linfa può irritare la pelle\.$/)
  expect(await group("Rinvaso").locator(".fact").allInnerTexts()).toEqual([expect.stringMatching(/^Ultima volta/), expect.stringMatching(/^Prossima volta\s/), expect.stringMatching(/^Terra\s+Corteccia per orchidee, terriccio per acidofile$/)])
  await elena.waitForTimeout(600)
  await group("Potatura").getByRole("button", { name: "Potata oggi" }).click()
  await group("Potatura").getByText("Fatto", { exact: true }).waitFor()
  expect(await group("Potatura").locator(".fact").innerText()).toMatch(/^Ultima volta\s+Oggi$/i)
  await elena.waitForTimeout(600); await group("Potatura").getByRole("button", { name: "Annulla" }).click()
  await group("Potatura").getByRole("button", { name: "Potata oggi" }).waitFor(); await sent(elena)
})

test("a cutting of a succulent dries before it goes into the soil; what is only bad to eat needs no gloves", async () => {
  await elena.goto(`/plant/${ids["Filo di cuori"]}/year`)
  expect(await group("Nuove piante").locator("p").innerText()).toMatch(/infilala nella terra umida\. Prima lascia asciugare il taglio per qualche giorno\.$/)
  await elena.goto(`/plant/${ids.Salvia}/year`); await group("Potatura").waitFor()
  expect(await elena.getByText("guanti").count()).toBe(0)
})

test("what is new stands on Today for some days, and leads to the month", async () => {
  await tab(elena, "Oggi").click()
  await elena.locator(".row", { hasText: "Questo mese" }).getByText(/Potatura: Salvia/).waitFor()
  await elena.clock.setSystemTime(NOW + 7 * DAY); await elena.goto("/")
  await elena.locator(".act button").first().waitFor()
  expect(await elena.locator(".row", { hasText: "Questo mese" }).count()).toBe(0)
})
