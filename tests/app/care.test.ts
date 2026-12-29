// What a plant needs, on its page, and what those values rest on.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Plant } from "../../shared/types.ts"
import { add, button, type House, look, openHouse, sent, tell } from "./house.ts"

let house: House, elena: Page
const ids: Record<string, string> = {}
const plant = (name: string, more: Partial<Plant> = {}) => add("plant", { name, pot: "medium", ...more }, (ids[name] = crypto.randomUUID()))
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await tell(elena, plant("Monstera", { species: "Monstera deliciosa", type: "climber" }), plant("Lavanda", { species: "Lavandula angustifolia", type: "mediterranean" }), plant("Passiflora", { species: "Passiflora caerulea", type: "climber", pot: "ground" }),
    plant("Cuore", { species: "Hoya kerrii", type: "climber", wild: "w" }), plant("Leccio", { species: "Quercus ilex", type: "tree", wild: "t246" }), plant("Taro", { species: "Colocasia esculenta", type: "tropical" }), plant("Zia Bartola", { type: "fern" }), plant("Pianta 1"), plant("Pianta 2"))
  await tell(elena, add("answer", { plant: ids.Monstera, kind: "watered", at: Date.now() - 20 * 86_400_000 }))
  await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

const open = async (p: Page, name: string) => { await p.goto(`/plant/${ids[name]}`); await p.getByRole("heading", { name: "Cura" }).waitFor() }
/** The rows of "Care": what, and its value. */
const care = async (p: Page) => Object.fromEntries((await p.locator(".care .fact").allInnerTexts()).map((s) => s.split(/\n+/).map((x) => x.replace(/\s+/gu, " ").trim()) as [string, string]))
const known = async (name: string) => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { plant: Plant[] } }).rows.plant.find((p) => p.id === ids[name])!

test("a common plant: light, cold, cats and dogs, without a word on where they come from", async () => {
  await open(elena, "Monstera")
  expect(await care(elena)).toEqual({ "Luce": "Molta, senza sole", "Freddo": "Al riparo sotto 10 °C", "Cani e gatti": "Tossica, tienila lontana" })
  expect(await elena.locator(".care p").count()).toBe(0)
  await open(elena, "Lavanda")
  expect(await care(elena)).toEqual({ "Luce": "Sole pieno", "Freddo": "Al riparo sotto -10 °C", "Cani e gatti": "Tossica, tienila lontana" })
  // in the ground it bears more than in a pot, and the page says the degrees at which the alarm comes
  await open(elena, "Passiflora")
  expect((await care(elena)).Freddo).toBe("Al riparo sotto -10 °C")
})

test("what a common plant is, with its family, is said also without a network", async () => {
  await elena.context().route("**/species/**", (r) => r.abort())
  await open(elena, "Lavanda"); await elena.getByText("Lavandula angustifolia, famiglia Lamiaceae").waitFor()
  await elena.context().unroute("**/species/**")
})

test("a rare plant says from which others it starts, and never that it is safe", async () => {
  await open(elena, "Cuore")
  await elena.getByText("Per Hoya kerrii non ho valori sicuri. Parto da quelli del genere Hoya.").waitFor()
  expect(await care(elena)).toMatchObject({ "Luce": "Molta, senza sole", "Cani e gatti": "Non lo so, tienila lontana" })
  await open(elena, "Leccio")
  await elena.getByText("Per Quercus ilex non ho valori sicuri. Parto da quelli del suo tipo: albero o da frutto.").waitFor()
  expect(await care(elena)).toMatchObject({ "Freddo": "Al riparo sotto -5 °C" })
})

test("whose word each value is, one tap away; of another plant of the family it says so", async () => {
  await open(elena, "Monstera")
  await button(elena, "Da dove vengono i dati").click()
  const sheet = elena.getByRole("dialog", { name: "Da dove vengono i dati" })
  await sheet.getByRole("link", { name: "RHS" }).first().waitFor()
  expect(await sheet.locator("h3").allTextContents()).toEqual(["Come annaffiarla", "Che acqua", "Concime", "Luce", "Freddo", "Cani e gatti"])
  const links = await sheet.getByRole("link").evaluateAll((list) => list.map((a) => [a.textContent, (a as HTMLAnchorElement).href]))
  for (const [name, href] of links) expect(href, name!).toMatch(/^https:\/\//)
  expect(links.find(([name]) => name === "NC State")![1]).toContain("plants.ces.ncsu.edu")
  expect((await sheet.locator("a").first().boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await open(elena, "Taro")
  await elena.getByText("Per Colocasia esculenta non ho valori sicuri. Parto da quelli della famiglia Araceae.").waitFor()
  // without a network the page is whole, and only the sheet says that it cannot
  await elena.context().route("**/species/**", (r) => r.abort())
  await open(elena, "Zia Bartola"); await button(elena, "Da dove vengono i dati").click()
  await sheet.getByRole("alert").waitFor()
  await elena.context().unroute("**/species/**")
})

test("a plant that nobody told what it is asks for it, and a tap is enough", async () => {
  await open(elena, "Zia Bartola")
  await elena.getByText("Dimmi che pianta è: avrò valori più precisi.").waitFor()
  expect(await care(elena)).toMatchObject({ "Luce": "Molta, senza sole", "Cani e gatti": "Non lo so, tienila lontana" })
  await open(elena, "Pianta 1")
  // nothing is known: nothing is said, but that
  expect(await care(elena)).toEqual({ "Cani e gatti": "Non lo so, tienila lontana" })
  await button(elena, "Che pianta è?").click()
  const sheet = elena.getByRole("dialog", { name: "Che pianta è?" })
  await sheet.getByRole("searchbox").fill("basil")
  await sheet.getByRole("button", { name: /Ocimum basilicum/ }).click()
  await elena.getByRole("heading", { name: "Basilico" }).waitFor()
  await elena.locator(".care").getByText("Sole pieno").waitFor()
  expect(await sheet.count()).toBe(0)
  await sent(elena)
  expect(await known("Pianta 1")).toMatchObject({ name: "Basilico", species: "Ocimum basilicum", type: "herb" })
  await open(elena, "Pianta 2")
  await button(elena, "Che pianta è?").click(); await sheet.getByText("Orchidea", { exact: true }).click()
  await elena.locator(".care").getByText("Molta, senza sole").waitFor(); await sent(elena)
  expect(await known("Pianta 2")).toMatchObject({ name: "Pianta 2", species: null, type: "orchid" })
})

test("why today: the name of the plant, else of the plants it starts from", async () => {
  await open(elena, "Monstera")
  await button(elena, "Perché oggi?").click()
  await elena.getByRole("dialog").getByText("Monstera, vaso medio").waitFor()
})

test("south of the equator the months turn round", async () => {
  const r = await elena.request.put("/api/town", { data: { name: "Montevideo", lat: -34.9, lon: -56.19, tz: "America/Montevideo" } })
  expect(r.ok()).toBe(true)
  await look(elena); await open(elena, "Monstera")
  await elena.locator(".row").filter({ hasText: "Concime" }).click()
  await expect.poll(() => elena.locator("dialog .fact").nth(2).innerText()).toMatch(/Ottobre\s?–\s?marzo/)
})
