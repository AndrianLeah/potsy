import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { button, type House, look, openHouse, sent, tab } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => { house = await openHouse(); elena = (await house.person("Elena")).page }, 60_000)
afterAll(async () => { await house?.close() })

const field = (p: Page) => p.getByRole("searchbox", { name: "Cerca il nome" })
const found = (p: Page) => p.locator(".found button")
/** A found plant by its scientific name. */
const plant = (p: Page, latin: string) => found(p).filter({ hasText: latin })
const row = (p: Page, title: string) => p.getByRole("link").filter({ has: p.getByText(title, { exact: true }) })
/** What the server knows of this plant. */
const known = async (p: Page, name: string) => ((await (await p.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { plant: Record<string, unknown>[] } }).rows.plant.find((x) => x.name === name)
async function add(p: Page): Promise<void> { await button(p, "Aggiungi la pianta").click(); await p.waitForURL("**/plants"); await sent(p) }

test("three letters, a tap, and the plant is in the home with its name, species and type", async () => {
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("mel")
  for (const [name, latin] of [["Melissa", "Melissa officinalis"], ["Melanzana", "Solanum melongena"], ["Melograno", "Punica granatum"]] as const) await plant(elena, latin).getByText(name, { exact: true }).waitFor()
  await plant(elena, "Melissa officinalis").getByText("Melissa officinalis, aromatica tenera").waitFor()
  await plant(elena, "Melissa officinalis").click()
  await add(elena)
  expect(await known(elena, "Melissa")).toMatchObject({ species: "Melissa officinalis", wild: null, type: "herb" })
  // a second one gets a number
  await tab(elena, "Aggiungi").click()
  expect(await field(elena).inputValue()).toBe("")
  await field(elena).fill("melissa"); await plant(elena, "Melissa officinalis").click(); await add(elena)
  await row(elena, "Melissa 2").waitFor()
})

test("in English the same letters find other plants", async () => {
  const { page } = await house.person("Sara", { more: { locale: "en-GB" } })
  await page.goto("/add")
  const search = page.getByRole("searchbox", { name: "Search by name" })
  await search.fill("mel")
  await plant(page, "Cucumis melo").getByText("Melon", { exact: true }).waitFor()
  expect(await plant(page, "Solanum melongena").getByText("Melanzana").count()).toBe(0)
})

test("a plant that is not common, by its scientific name, also the old one", async () => {
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("hoya ker")
  await plant(elena, "Hoya kerrii").click()
  await add(elena)
  expect(await known(elena, "Hoya kerrii")).toMatchObject({ species: "Hoya kerrii", wild: "w", type: "climber" })
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("Calathea zebr")
  await plant(elena, "Goeppertia zebrina").waitFor()
  await field(elena).fill("sansevieria trif")
  await plant(elena, "Dracaena trifasciata").waitFor()
  expect(await plant(elena, "Dracaena trifasciata").count()).toBe(1)
  await field(elena).fill("Philodendron erubescens Pink Princess")
  await plant(elena, "Philodendron erubescens").waitFor()
})

test("the exact name of a common plant and Enter are enough; any other name is kept as it is", async () => {
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("basilico"); await field(elena).press("Enter")
  await add(elena)
  expect(await known(elena, "basilico")).toMatchObject({ species: "Ocimum basilicum", type: "herb" })
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("La zia Bartola")
  await elena.getByText("Non la trovo. Scegli il tipo: parto da quello.").waitFor()
  // before the long list of types, not after it
  expect((await button(elena, 'Usa "La zia Bartola"').boundingBox())!.y).toBeLessThan((await elena.getByRole("radiogroup").boundingBox())!.y)
  await button(elena, 'Usa "La zia Bartola"').click()
  await add(elena)
  expect(await known(elena, "La zia Bartola")).toMatchObject({ species: null, type: null })
  // nothing found, but the type is known
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("Cactus di Ugo")
  await elena.getByText("Succulenta", { exact: true }).click()
  await add(elena)
  expect(await known(elena, "Cactus di Ugo")).toMatchObject({ species: null, type: "succulent" })
})

test("an answer that comes late does not take the place of a newer one", async () => {
  await tab(elena, "Aggiungi").click()
  let free = () => {}
  const wait = new Promise<void>((r) => { free = r }), asked = elena.waitForRequest((r) => r.url().includes("/species/") && !r.url().includes("names-"))
  await elena.route("**/species/**", async (r) => { await wait; await r.continue().catch(() => {}) })
  await field(elena).fill("quercus il"); await asked
  await field(elena).fill("menta"); await plant(elena, "Mentha spicata").waitFor()
  free()
  await elena.waitForTimeout(700)
  expect(await plant(elena, "Quercus").count()).toBe(0)
  await plant(elena, "Mentha spicata").waitFor()
  await elena.unroute("**/species/**")
})

test("without a network the common plants are still found, and the app says that it is only them", async () => {
  const { page, context } = await house.person("Marta")
  await tab(page, "Aggiungi").click()
  await context.route("**/species/**", (r) => r.abort())
  await field(page).fill("rosmarinus"); await plant(page, "Salvia rosmarinus").waitFor().catch(() => {})
  await field(page).fill("rosmar"); await plant(page, "Salvia rosmarinus").waitFor()
  await page.getByText("Senza rete cerco solo tra le più comuni.").waitFor()
  await context.unroute("**/species/**")
  // an app older than the server: in place of the list comes the page
  await context.route("**/species/**", (r) => r.fulfill({ contentType: "text/html", body: "<html>" }))
  await field(page).fill("rosma"); await page.getByText("Senza rete cerco solo tra le più comuni.").waitFor()
  await plant(page, "Salvia rosmarinus").waitFor()
})

test("a plant already in the home is told what it is, and keeps the name it was given", async () => {
  await row(elena, "La zia Bartola").or(tab(elena, "Piante")).first().click()
  if (elena.url().endsWith("/plants")) await row(elena, "La zia Bartola").click()
  await button(elena, "Modifica").click()
  await elena.getByRole("button", { name: /^Che pianta è\?/ }).click()
  const sheet = elena.getByRole("dialog", { name: "Che pianta è?" })
  await sheet.getByRole("searchbox").fill("lingua")
  await plant(elena, "Dracaena trifasciata").click()
  await elena.getByRole("button", { name: /^Che pianta è\?/ }).getByText("Dracaena trifasciata").waitFor()
  // the type comes with it, and there is nothing to choose
  expect(await elena.getByRole("button", { name: /^Tipo/ }).count()).toBe(0)
  await button(elena, "Salva").click()
  await elena.getByRole("heading", { name: "La zia Bartola" }).waitFor(); await sent(elena)
  expect(await known(elena, "La zia Bartola")).toMatchObject({ species: "Dracaena trifasciata", type: "succulent" })
})

test("the type can be corrected for a plant without values of its own, and without a species", async () => {
  await tab(elena, "Piante").click(); await row(elena, "Hoya kerrii").click(); await button(elena, "Modifica").click()
  await elena.getByRole("button", { name: /^Tipo/ }).click()
  await elena.getByRole("dialog", { name: "Che tipo è?" }).getByText("Succulenta", { exact: true }).click()
  await button(elena, "Salva").click(); await elena.getByRole("heading", { name: "Hoya kerrii" }).waitFor(); await sent(elena)
  expect(await known(elena, "Hoya kerrii")).toMatchObject({ species: "Hoya kerrii", type: "succulent" })
  // only the type is known: the species goes
  await button(elena, "Modifica").click()
  await elena.getByRole("button", { name: /^Che pianta è\?/ }).click()
  await elena.getByRole("dialog", { name: "Che pianta è?" }).getByText("Felce", { exact: true }).click()
  await button(elena, "Salva").click(); await elena.getByRole("heading", { name: "Hoya kerrii" }).waitFor(); await sent(elena)
  expect(await known(elena, "Hoya kerrii")).toMatchObject({ species: null, wild: null, type: "fern" })
  await look(elena)
})
