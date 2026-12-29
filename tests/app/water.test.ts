// The tap water of the home, the plants that mind it, and where everything the app knows comes from.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Home, Plant } from "../../shared/types.ts"
import { add, button, type House, look, openHouse, tell } from "./house.ts"

let house: House, elena: Page
const plant = (name: string, more: Partial<Plant>) => add("plant", { name, pot: "small", ...more })
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await tell(elena, plant("Calatea", { species: "Goeppertia makoyana", type: "tropical" }), plant("Orchidea", { species: "Phalaenopsis", type: "orchid" }), plant("Basilico", { species: "Ocimum basilicum", type: "herb" }), plant("Boh", {}))
  await look(elena); await elena.goto("/area")
}, 60_000)
afterAll(async () => { await house?.close() })

const field = (p: Page) => p.getByRole("textbox", { name: "Durezza" }), unit = (p: Page, name: string) => p.getByRole("radio", { name, exact: true })
const minds = (p: Page) => p.locator(".row").filter({ hasText: "Meglio acqua piovana" }).locator("b").allTextContents()
const known = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { home: Home[] } }).rows.home[0]!.hardness

test("hard water: it says so, and which plants of the home mind it", async () => {
  await elena.getByRole("heading", { name: "Zona e acqua" }).waitFor()
  await elena.getByText("Il numero è sul sito dell'acquedotto o in bolletta.").waitFor()
  expect(await button(elena, "Salva").count()).toBe(0)
  await field(elena).fill("32"); await button(elena, "Salva").click()
  await elena.getByText("È acqua dura. Il numero è sul sito dell'acquedotto o in bolletta.").waitFor()
  expect(await minds(elena)).toEqual(["Calatea", "Orchidea"])
  // of the fluoride one of them minds a filter jug takes out little
  await elena.locator(".row").filter({ hasText: "Calatea" }).getByText("Meglio acqua piovana o distillata").waitFor()
  expect(await known()).toBe(32)
  // the other phone knows, and a young person cannot change it
  const { page } = await house.person("Paolo", { role: "young" })
  await page.goto("/area"); await page.getByText("È acqua dura.").waitFor()
  await page.locator(".fact").filter({ hasText: "Durezza" }).getByText("32 gradi francesi").waitFor()
  expect(await field(page).count()).toBe(0)
  await page.context().close()
})

test("the same water in other units; what is typed is in the unit chosen", async () => {
  await unit(elena, "gradi tedeschi").click()
  expect(await field(elena).inputValue()).toBe("17,9")
  await unit(elena, "mg/L").click()
  expect(await field(elena).inputValue()).toBe("320")
  // typed first, the unit after: the number stays as it was typed
  await field(elena).fill("10"); await unit(elena, "gradi tedeschi").click()
  expect(await field(elena).inputValue()).toBe("10")
  await field(elena).press("Enter")
  await elena.getByText("È acqua un po' dura.").waitFor()
  expect(await known()).toBe(17.8)
  expect(await minds(elena)).toEqual(["Calatea", "Orchidea"])
  // the unit is remembered
  await elena.reload()
  await expect.poll(() => field(elena).inputValue()).toBe("10")
  await field(elena).fill("5,5"); await button(elena, "Salva").click()
  await elena.getByText("È acqua dolce.").waitFor()
  expect(await minds(elena)).toEqual([])
})

test("the unit of the bills of each country is there first: seven is hard water in Russian, sixty is soft in Brazil", async () => {
  for (const [locale, name, typed, is, says] of [["ru-RU", "мг-экв/л", "7", 35, "Это жёсткая вода."], ["uk-UA", "ммоль/дм³", "7", 35, "Це жорстка вода."], ["pt-BR", "mg/L", "60", 6, "É água mole."]] as const) {
    await elena.request.put("/api/water", { data: { hardness: null } })
    const { page } = await house.person("Elena", { more: { locale } })
    await page.goto("/area"); await page.getByRole("radio", { name, exact: true }).and(page.locator("[aria-checked=true]")).waitFor()
    await page.locator("form input").nth(1).fill(typed); await page.locator("form").nth(1).getByRole("button").last().click()
    await page.getByText(says).waitFor()
    expect(await known()).toBeCloseTo(is, 0)
    await page.context().close()
  }
  await elena.reload(); await expect.poll(() => field(elena).inputValue()).toBe("3,4"); await field(elena).fill("5,5"); await button(elena, "Salva").click(); await elena.getByText("È acqua dolce.").waitFor()
})

test("what cannot be is refused, and an empty field takes it away", async () => {
  // the answer to the last one is written in the field: only then another can be typed
  await expect.poll(known).toBe(9.8); await expect.poll(() => button(elena, "Salva").count()).toBe(0)
  for (const wrong of ["dura", "900", "-3", "1,2,3"]) {
    await field(elena).fill(wrong); await button(elena, "Salva").click()
    await elena.getByRole("alert").getByText("Scrivi solo il numero. Se è molto alto, controlla l'unità.").waitFor()
  }
  expect(await known()).toBe(9.8)
  await field(elena).fill(""); await button(elena, "Salva").click()
  await expect.poll(known).toBe(null)
  await expect.poll(() => elena.getByText("È acqua dolce.").count()).toBe(0)
})

test("where it all comes from: each source with its licence and its link", async () => {
  await elena.goto("/settings")
  await elena.getByRole("link", { name: "Da dove vengono i dati" }).click()
  await elena.getByRole("heading", { name: "Da dove vengono i dati" }).waitFor()
  const all = await elena.locator("main a[target=_blank]").evaluateAll((list) => list.map((a) => [a.textContent, (a as HTMLAnchorElement).href] as const)), of = (text: string) => all.find(([is]) => is!.includes(text))
  for (const [name, licence, site] of [["World Checklist of Vascular Plants", "CC BY 4.0", "kew.org"], ["Ecological Indicator Values for Europe", "CC BY 4.0", "doi.org"], ["Wikidata", "CC0", "wikidata.org"], ["Pl@ntNet", "", "plantnet.org"], ["Open-Meteo.com", "CC BY 4.0", "open-meteo.com"], ["GeoNames", "CC BY 4.0", "geonames.org"], ["Google Sans Flex", "SIL Open Font License 1.1", "fonts.google.com"]] as const) {
    const [text, href] = of(name)!
    expect(text).toContain(licence); expect(new URL(href).hostname).toContain(site)
  }
  await elena.getByRole("link", { name: "CC BY 4.0", exact: true }).waitFor()
  await elena.getByText("Università, giardini botanici e società di orticoltura, in parole nostre").waitFor()
})
