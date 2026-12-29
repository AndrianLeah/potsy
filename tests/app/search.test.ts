import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add as make, button, type House, look, openHouse, sent, tab, tell } from "./house.ts"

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
  expect(await known(elena, "Basilico")).toMatchObject({ species: "Ocimum basilicum", type: "herb" })
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("La zia Bartola")
  await elena.getByText("Non la trovo. Scegli il tipo: parto da quello.").waitFor()
  // the long list of types comes only to who asks for it
  expect(await elena.getByRole("radiogroup").count()).toBe(0)
  await button(elena, 'Usa "La zia Bartola"').click()
  await add(elena)
  expect(await known(elena, "La zia Bartola")).toMatchObject({ species: null, type: null })
  // nothing found, but the type is known
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("Cactus di Ugo")
  await button(elena, "Che tipo è?").click()
  await elena.getByText("Succulenta", { exact: true }).click()
  await add(elena)
  expect(await known(elena, "Cactus di Ugo")).toMatchObject({ species: null, type: "succulent" })
})

test("the key that says Search on a half-written name shows what was found, and adds nothing", async () => {
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("hoya ker"); await field(elena).press("Enter")
  // the keyboard goes away, the plants under it can be seen
  await expect.poll(() => field(elena).evaluate((e) => e === document.activeElement)).toBe(false)
  await plant(elena, "Hoya kerrii").waitFor()
  expect(new URL(elena.url()).pathname).toBe("/add")
  expect(await elena.getByRole("button", { name: /da finire$/ }).count()).toBe(0)
})

test("in the sheet the same key neither goes on nor saves; the whole name of a common plant chooses it", async () => {
  const sheet = elena.getByRole("dialog", { name: "Che pianta è?" })
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("Quella di Pia"); await button(elena, 'Usa "Quella di Pia"').click(); await button(elena, "Aggiungi la pianta").waitFor()
  await elena.goto("/add/names"); await button(elena, "Che pianta è?").click()
  await sheet.getByRole("searchbox").fill("hoya ker"); await sheet.getByRole("searchbox").press("Enter")
  await plant(elena, "Hoya kerrii").waitFor(); await elena.waitForTimeout(200)
  expect(new URL(elena.url()).pathname).toBe("/add/names")
  await sheet.getByRole("searchbox").fill("menta"); await sheet.getByRole("searchbox").press("Enter")
  await button(elena, "Mentha spicata").click()
  // it is known: no type is the chosen one, not even "I don't know"
  if (await button(elena, "Oppure scegli il tipo").count()) await button(elena, "Oppure scegli il tipo").click()
  await sheet.getByRole("radio").first().waitFor()
  expect(await sheet.locator("[aria-checked=true]").count()).toBe(0)
  await button(elena, "Chiudi").click(); await button(elena, "Avanti").click(); await add(elena)
  await row(elena, "Quella di Pia").click(); await button(elena, "Modifica").click()
  await elena.getByRole("button", { name: /^Nome scientifico/ }).click()
  await sheet.getByRole("searchbox").fill("hoya ker"); await sheet.getByRole("searchbox").press("Enter")
  await plant(elena, "Hoya kerrii").waitFor(); await elena.waitForTimeout(200)
  expect(new URL(elena.url()).pathname).toMatch(/\/edit$/)
  await plant(elena, "Hoya kerrii").click()
  await elena.getByRole("button", { name: /^Nome scientifico/ }).getByText("Hoya kerrii").waitFor()
})

test("how many plants were found is said to whoever does not see them", async () => {
  await elena.goto("/add")
  const said = elena.locator("[role=status]").filter({ hasText: "piante" })
  // it is there from the start: a reader says only what changes in it
  expect(await elena.locator("[role=status]").count()).toBe(1)
  await field(elena).fill("melissa off"); await elena.locator("[role=status]").getByText("1 pianta", { exact: true }).waitFor()
  await field(elena).fill("mel"); await said.getByText("8 piante", { exact: true }).waitFor()
  await field(elena).fill(""); await expect.poll(() => elena.locator("[role=status]").textContent()).toBe("")
})

test("an answer that comes late does not take the place of a newer one", async () => {
  // without the service worker, which would ask in the place of the page
  const { page } = await house.person("Bruno", { more: { serviceWorkers: "block" } })
  await tab(page, "Aggiungi").click()
  let free = () => {}
  const wait = new Promise<void>((r) => { free = r }), asked = page.waitForRequest((r) => r.url().includes("/species/") && !r.url().includes("names-"))
  let held = false
  await page.route("**/species/**", async (r) => { if (held || r.request().url().includes("names-")) { await r.continue(); return } held = true; await wait; await r.continue().catch(() => {}) })
  await field(page).fill("quercus il"); await asked
  // the newer one has all its plants, also those of the long list; only then comes the old one
  await field(page).fill("mentha long"); await plant(page, "Mentha longifolia").waitFor()
  await page.evaluate(() => { const w = window as unknown as { oaks: number }; w.oaks = 0; new MutationObserver(() => { if (document.body.textContent!.includes("Quercus")) w.oaks++ }).observe(document.body, { subtree: true, childList: true, characterData: true }) })
  const late = page.waitForResponse((r) => r.url().includes("/species/")); free(); await late
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => (window as unknown as { oaks: number }).oaks)).toBe(0)
  await plant(page, "Mentha longifolia").waitFor()
  await page.unroute("**/species/**")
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
  await page.evaluate(() => { const w = window as unknown as { how: string[] }, ask = window.fetch; w.how = []; window.fetch = (url, init) => { if (String(url).includes("/species/")) w.how.push(init?.cache ?? "usual"); return ask(url, init) } })
  await field(page).fill("rosma"); await page.getByText("Senza rete cerco solo tra le più comuni.").waitFor()
  // the phone would keep that page for a year in the place of the list: it is asked again, past what is kept
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { how: string[] }).how)).sort()).toEqual(["reload", "reload", "reload", "usual", "usual", "usual"])
  await plant(page, "Salvia rosmarinus").waitFor()
})

test("a plant already in the home is told what it is, and keeps the name it was given", async () => {
  await row(elena, "La zia Bartola").or(tab(elena, "Piante")).first().click()
  if (elena.url().endsWith("/plants")) await row(elena, "La zia Bartola").click()
  await button(elena, "Modifica").click()
  await elena.getByRole("button", { name: /^Nome scientifico/ }).click()
  const sheet = elena.getByRole("dialog", { name: "Che pianta è?" })
  await sheet.getByRole("searchbox").fill("lingua")
  await plant(elena, "Dracaena trifasciata").click()
  await elena.getByRole("button", { name: /^Nome scientifico/ }).getByText("Dracaena trifasciata").waitFor()
  // the type comes with it, and there is nothing to choose
  expect(await elena.getByRole("button", { name: /^Tipo/ }).count()).toBe(0)
  await button(elena, "Salva").click()
  await elena.getByRole("heading", { name: "La zia Bartola" }).waitFor(); await sent(elena)
  expect(await known(elena, "La zia Bartola")).toMatchObject({ species: "Dracaena trifasciata", type: "succulent" })
})

test("renaming a plant changes its name and nothing else, and a name the app gave goes with the plant it was of", async () => {
  await tell(elena, make("plant", { name: "Felicia amelloides", species: "Felicia amelloides", type: "flowers", wild: "s", pot: "small" })); await look(elena)
  await tab(elena, "Piante").click(); await row(elena, "Felicia amelloides").click(); await button(elena, "Modifica").click()
  // the name of quite another plant, one with values of its own
  await elena.getByLabel("Nome della pianta").fill("Basilico viola"); await button(elena, "Salva").click(); await elena.getByRole("heading", { name: "Basilico viola" }).waitFor(); await sent(elena)
  expect(await known(elena, "Basilico viola")).toMatchObject({ species: "Felicia amelloides", type: "flowers", wild: "s" })
  await button(elena, "Felicia amelloides, famiglia Asteraceae").click()
  await field(elena).fill("aglaonema"); await plant(elena, "Aglaonema commutatum").click(); await elena.locator(".which").getByText("Aglaonema commutatum").waitFor(); await sent(elena)
  expect(await known(elena, "Basilico viola")).toMatchObject({ species: "Aglaonema commutatum", type: "tropical", wild: null })
  // nobody chose this name
  await tell(elena, make("plant", { name: "Crassula lactea 2", species: "Crassula lactea", type: "succulent", pot: "small" })); await look(elena)
  await tab(elena, "Piante").click(); await row(elena, "Crassula lactea 2").click(); await elena.locator(".which").click()
  await field(elena).fill("crassula ovata"); await plant(elena, "Crassula ovata").click(); await elena.getByRole("heading", { name: "Albero di giada" }).waitFor(); await sent(elena)
  expect(await known(elena, "Albero di giada")).toMatchObject({ species: "Crassula ovata" })
})

test("a whole genus or a family can be chosen by who knows no more", async () => {
  await tab(elena, "Aggiungi").click()
  await field(elena).fill("felicia"); await found(elena).getByText("Genere Felicia, da fiore").waitFor()
  await field(elena).fill("rosacea"); await found(elena).getByText("Famiglia Rosaceae").click(); await add(elena)
  expect(await known(elena, "Rosaceae")).toMatchObject({ species: "Rosaceae", type: null, wild: null })
})

test("the type can be corrected for a plant without values of its own, and without a species", async () => {
  await tab(elena, "Piante").click(); await row(elena, "Hoya kerrii").click(); await button(elena, "Modifica").click()
  await elena.getByRole("button", { name: /^Tipo/ }).click()
  await elena.getByRole("dialog", { name: "Che tipo è?" }).getByText("Succulenta", { exact: true }).click()
  await button(elena, "Salva").click(); await elena.getByRole("heading", { name: "Hoya kerrii" }).waitFor(); await sent(elena)
  expect(await known(elena, "Hoya kerrii")).toMatchObject({ species: "Hoya kerrii", type: "succulent" })
  // only the type is known: the species goes
  await button(elena, "Modifica").click()
  await elena.getByRole("button", { name: /^Nome scientifico/ }).click()
  await elena.getByRole("dialog", { name: "Che pianta è?" }).getByText("Felce", { exact: true }).click()
  await button(elena, "Salva").click(); await elena.getByRole("heading", { name: "Hoya kerrii" }).waitFor(); await sent(elena)
  expect(await known(elena, "Hoya kerrii")).toMatchObject({ species: null, wild: null, type: "fern" })
  await look(elena)
})
