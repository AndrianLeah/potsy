// How to water a plant, what to feed it with, and when: on its page and on Today.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Answer, Plant } from "../../shared/types.ts"
import { add, button, type House, look, openHouse, sent, tell } from "./house.ts"

// a morning of the last May, in the months of most plants: the server takes no answer from days to come
const DAY = 86_400_000, may = (year: number) => Date.UTC(year, 4, 12, 8), year = new Date().getUTCFullYear(), NOW = may(year) < Date.now() ? may(year) : may(year - 1)
let house: House, elena: Page
const ids: Record<string, string> = {}
const plant = (name: string, more: Partial<Plant> = {}) => add("plant", { name, pot: "medium", ...more }, (ids[name] = crypto.randomUUID()))
const said = (name: string, kind: Answer["kind"], days: number, note?: string) => add("answer", { plant: ids[name], kind, at: NOW - days * DAY, ...(note && { note }) })
beforeAll(async () => {
  house = await openHouse()
  elena = (await house.person("Elena")).page
  await tell(elena, add("place", { name: "Balcone", kind: "balcony", position: 1 }, (ids.Balcone = crypto.randomUUID())))
  await tell(elena, plant("Filodendro", { species: "Philodendron hederaceum", type: "climber" }), plant("Potos", { species: "Epipremnum aureum", type: "climber" }), plant("Calatea", { species: "Goeppertia makoyana", type: "tropical" }), plant("Vanda", { species: "Phalaenopsis", type: "orchid" }), plant("Felce", { species: "Asplenium nidus", type: "fern" }),
    plant("Lavanda", { species: "Lavandula angustifolia", type: "mediterranean", place: ids.Balcone }), plant("Pomodoro", { species: "Solanum lycopersicum", type: "fruitveg", pot: "ground" }), plant("Aglaonema", { species: "Aglaonema commutatum", type: "tropical" }), plant("Pianta 1"))
  await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

const open = async (p: Page, name: string) => { await p.goto(`/plant/${ids[name]}`); await p.getByRole("heading", { name: "Cura" }).waitFor() }
const row = (p: Page, title: string) => p.locator(".row").filter({ has: p.getByText(title, { exact: true }) })
const facts = async (p: Page) => Object.fromEntries((await p.locator("dialog .fact").allInnerTexts()).map((s) => s.split(/\n+/).map((x) => x.replace(/\s+/gu, " ").trim()) as [string, string]))
const close = (p: Page) => p.getByRole("dialog").getByRole("button", { name: "Chiudi" }).click()
const fed = async (name: string) => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { answer: Answer[] } }).rows.answer.filter((a) => a.plant === ids[name] && a.kind === "fed" && !a.undone).length

test("how to water: when in the row, how and with which water in its sheet", async () => {
  await open(elena, "Filodendro")
  await row(elena, "Come annaffiarla").getByText("Infila un dito nella terra: se a 2 o 3 cm è asciutta, bagnala", { exact: true }).waitFor()
  await row(elena, "Come annaffiarla").click()
  const sheet = elena.getByRole("dialog", { name: "Come annaffiarla" })
  await sheet.getByText(/^Come\s*Piano, su tutta la terra/).waitFor()
  await close(elena)
  // how hard the water is here nobody has said yet, nor anyone we trust whether this one minds it
  await open(elena, "Potos"); await row(elena, "Come annaffiarla").click(); await sheet.getByText("Quando", { exact: true }).waitFor()
  expect(await sheet.getByText("Che acqua").count()).toBe(0)
  await close(elena)
  await open(elena, "Lavanda"); await row(elena, "Come annaffiarla").click()
  // on a balcony also the time of the day
  await sheet.getByText("Fuori, meglio la mattina presto o la sera.").waitFor()
})

test("a plant that minds lime hears what the water of this home does to it", async () => {
  await open(elena, "Felce"); await row(elena, "Come annaffiarla").click()
  const sheet = elena.getByRole("dialog", { name: "Come annaffiarla" })
  await sheet.getByText("Teme il calcare: meglio acqua piovana o filtrata.").waitFor()
  for (const [hardness, says] of [[26, "La vostra ha troppo calcare per lei: usa acqua piovana o filtrata."], [8, "Teme i sali che acqua e concime lasciano nella terra: ogni 4-6 mesi sciacquala con tanta acqua, tre volte il volume del vaso, e lascia scolare."]] as const) {
    expect((await elena.request.put("/api/water", { data: { hardness } })).ok()).toBe(true)
    await look(elena)
    await sheet.getByText(says).waitFor()
  }
})

test("a plant that minds fluoride hears of it, whatever the lime", async () => {
  await open(elena, "Calatea"); await row(elena, "Come annaffiarla").click()
  await elena.getByRole("dialog", { name: "Come annaffiarla" }).getByText("Il fluoro, dove l'acqua del rubinetto ne ha, le secca le punte delle foglie: meglio acqua piovana o distillata.").waitFor()
})

test("in any other pot hard water leaves lime, and the app says how to rinse it out, never that it is fine", async () => {
  expect((await elena.request.put("/api/water", { data: { hardness: 32 } })).ok()).toBe(true)
  await look(elena)
  const sheet = elena.getByRole("dialog", { name: "Come annaffiarla" }), rinse = sheet.getByText("La vostra lascia calcare nel vaso: ogni 4-6 mesi sciacqua la terra con tanta acqua")
  await open(elena, "Potos"); await row(elena, "Come annaffiarla").click(); await rinse.waitFor()
  // in the ground there is no pot to rinse
  await open(elena, "Pomodoro"); await row(elena, "Come annaffiarla").click(); await sheet.getByText("Come", { exact: true }).waitFor(); expect(await sheet.getByText("Che acqua").count()).toBe(0)
})

test("what to feed it with, how often and in which months; little, in the ground and unknown say so", async () => {
  await open(elena, "Vanda")
  await row(elena, "Concime").getByText("Concime per orchidee, ogni 2 settimane").waitFor()
  await row(elena, "Concime").click()
  expect(await facts(elena)).toMatchObject({ "Quale": "Concime per orchidee", "Ogni quanto": "Ogni 2 settimane", "Mesi": expect.stringMatching(/^Marzo ?– ?ottobre$/), "Ultima volta": "Non segnata" })
  await open(elena, "Lavanda"); await row(elena, "Concime").getByText("Poco o niente").waitFor(); await row(elena, "Concime").click()
  await elena.getByRole("dialog").getByText("Le basta la terra in cui sta.").waitFor()
  expect(await facts(elena)).toEqual({})
  await open(elena, "Pomodoro"); await row(elena, "Concime").click()
  await elena.getByRole("dialog").getByText("Nella terra trova quasi tutto da sola.").waitFor()
  await open(elena, "Aglaonema"); await row(elena, "Concime").click()
  await elena.getByRole("dialog").getByText("è la regola generale per i vasi").waitFor()
  await open(elena, "Pianta 1")
  expect(await row(elena, "Concime").count()).toBe(0)
})

test("on Today the feed comes with the water, for all in one tap that can be taken back", async () => {
  const { page, context } = await house.person("Bruno")
  await tell(page, ...["Filodendro", "Vanda", "Felce", "Aglaonema", "Lavanda"].flatMap((n) => [said(n, "watered", 60), said(n, "watered", 30)]))
  await context.clock.setSystemTime(NOW); await page.goto("/"); await look(page)
  // the fern is fed from May too; the aglaonema in summer, the lavender never
  const feed = row(page, "Dopo l'acqua, il concime")
  await feed.getByText(/^Concime per piante verdi: Felce e Filodendro\. Concime per orchidee: Vanda$|^Concime per orchidee: Vanda\. Concime per piante verdi: Felce e Filodendro$/).waitFor()
  await feed.getByRole("button", { name: "Fatto" }).click()
  await row(page, "Concime dato").getByText("Felce, Filodendro e Vanda").waitFor()
  await page.waitForTimeout(600)
  // also after going elsewhere and coming back, and after opening the app again
  await open(page, "Vanda"); await row(page, "Concime dato").waitFor()
  await page.goto("/"); await row(page, "Concime dato").getByText("Felce, Filodendro e Vanda").waitFor(); await page.waitForTimeout(600)
  await row(page, "Concime dato").getByRole("button", { name: "Annulla" }).click()
  await feed.waitFor()
  // what was found moist gets no water, and no feed
  await button(page, "Umida, Vanda").or(page.getByRole("button", { name: "Ancora umida, Vanda" })).click()
  await feed.getByText("Concime per piante verdi: Felce e Filodendro", { exact: true }).waitFor()
  // nor what is unwell
  await tell(page, add("answer", { plant: ids.Felce, kind: "trouble", at: NOW, note: "yellow.all.wet" })); await look(page)
  await feed.getByText("Concime per piante verdi: Filodendro", { exact: true }).waitFor()
  // the tap means those that had their water: the others may still be found moist
  await tell(page, add("answer", { plant: ids.Felce, kind: "better", at: NOW + 1000 })); await context.clock.setSystemTime(NOW + 60_000); await look(page)
  await feed.getByText("Concime per piante verdi: Felce e Filodendro", { exact: true }).waitFor()
  await page.getByRole("button", { name: "Annaffiata, Felce" }).click(); await page.waitForTimeout(600)
  await feed.getByRole("button", { name: "Fatto" }).click()
  await feed.getByText("Concime per piante verdi: Filodendro", { exact: true }).waitFor(); await page.waitForTimeout(600)
  await feed.getByRole("button", { name: "Fatto" }).click()
  await row(page, "Concime dato").getByText("Filodendro", { exact: true }).waitFor(); await page.waitForTimeout(600)
  // the last tap is taken back, not the one before
  await row(page, "Concime dato").getByRole("button", { name: "Annulla" }).click()
  await feed.getByText("Concime per piante verdi: Filodendro", { exact: true }).waitFor()
  // the day after there is nothing of yesterday to take back
  await page.waitForTimeout(600); await feed.getByRole("button", { name: "Fatto" }).click(); await row(page, "Concime dato").waitFor()
  await context.clock.setSystemTime(NOW + DAY); await page.goto("/"); await page.getByRole("heading", { name: "Oggi", exact: true }).waitFor()
  await expect.poll(() => row(page, "Concime dato").count()).toBe(0)
  // for the tests to come
  await sent(page)
  await tell(page, ...((await (await page.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { answer: Answer[] } }).rows.answer.filter((a) => a.kind === "fed" && !a.undone).map((a) => ({ table: "answer", id: a.id, set: { undone: 1 } })))
  await context.close()
})

test("on its page: when it is time, noted in one tap, and then the next date", async () => {
  const { page, context } = await house.person("Marta")
  await context.clock.setSystemTime(NOW); await open(page, "Filodendro"); await look(page)
  await page.waitForTimeout(600)
  await row(page, "Dopo l'acqua, il concime").getByRole("button", { name: "Fatto" }).click()
  await row(page, "Concime dato").waitFor()
  // the tap on its button does not open the sheet
  expect(await page.getByRole("dialog").count()).toBe(0)
  await page.waitForTimeout(600)
  await row(page, "Concime dato").getByText("Concime per piante verdi, una volta al mese").click()
  expect(await facts(page)).toMatchObject({ "Ultima volta": "Oggi", "Prossima volta": "11 giugno" })
  await close(page)
  await row(page, "Concime dato").getByRole("button", { name: "Annulla" }).click()
  await row(page, "Dopo l'acqua, il concime").waitFor()
  // on a day of its own, from the sheet
  await open(page, "Aglaonema"); await page.waitForTimeout(600); await row(page, "Concime").click(); await button(page, "Concimata oggi").click()
  await row(page, "Concime dato").waitFor()
  expect(await page.getByRole("dialog").count()).toBe(0)
  await context.close()
})

test("in winter nothing is asked, and what is noted reaches the others", async () => {
  await open(elena, "Vanda")
  await elena.clock.setSystemTime(NOW - 120 * DAY); await elena.goto("/")
  await elena.getByRole("heading", { name: "Oggi", exact: true }).waitFor()
  expect(await row(elena, "Dopo l'acqua, il concime").count()).toBe(0)
  await elena.clock.setSystemTime(Date.now()); await open(elena, "Vanda"); await elena.waitForTimeout(600)
  await row(elena, "Concime").click(); await button(elena, "Concimata oggi").click(); await row(elena, "Concime dato").waitFor()
  // once a day is enough
  await row(elena, "Concime dato").click(); await elena.getByRole("dialog").getByText("Ultima volta").waitFor()
  expect(await button(elena, "Concimata oggi").count()).toBe(0)
  await sent(elena)
  expect(await fed("Vanda")).toBe(1)
})
