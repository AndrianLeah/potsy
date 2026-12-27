// The names that come from the photos: Pl@ntNet is played by house.ts.
import type { Page } from "playwright-core"
import { afterAll, afterEach, beforeAll, expect, test } from "vitest"
import { add, button, type House, look, openHouse, picture, sent, tell } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => { house = await openHouse(); elena = (await house.person("Elena")).page }, 60_000)
afterAll(async () => { await house?.close() })
afterEach(() => { house.names.length = house.photos.length = 0; house.slow = Promise.resolve() })

const names = (p: Page) => p.getByLabel("Nome della pianta")
const values = (p: Page) => names(p).evaluateAll((all) => all.map((i) => (i as HTMLInputElement).value))
const row = (p: Page, title: string) => p.getByRole("link").filter({ has: p.getByText(title, { exact: true }) })
const COLOURS = ["#3a3", "#a33", "#33a", "#aa3", "#3aa", "#a3a"]
async function choose(p: Page, n: number): Promise<void> {
  await p.goto("/add")
  await p.locator("input[type=file][multiple]").setInputFiles(await Promise.all(COLOURS.slice(0, n).map((c) => picture(p, c))))
  await p.getByRole("heading", { name: "Che piante sono" }).waitFor()
}
async function finish(p: Page): Promise<void> { await button(p, "Avanti").click(); await p.getByRole("button", { name: /^Aggiungi (la pianta|\d+ piante)$/ }).click(); await p.waitForURL("**/plants"); await sent(p) }
/** Takes away the plants still to finish. */
async function drop(p: Page): Promise<void> { const x = p.getByRole("button", { name: /^Togli/ }); while (await x.count()) await x.first().click(); await p.waitForURL("**/add") }
const plants = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { plant: { name: string; species: string | null; type: string | null; wild: string | null; photo: string }[] } }).rows.plant
const plant = async (name: string) => (await plants()).find((p) => p.name === name)
function hold(): () => void { let go = () => {}; house.slow = new Promise((r) => { go = r }); return go }

test("six photos, six plants: each with the name of its own, and of the unsure one it says so", async () => {
  house.names.push({ "Ocimum basilicum": 0.91, "Mentha spicata": 0.03 }, { "Monstera deliciosa": 0.8 }, { "Hoya kerrii": 0.7 }, { "Sansevieria trifasciata": 0.6 }, { "Ocimum basilicum": 0.5 }, { "Rosa canina": 0.12, "Rosa rubiginosa": 0.1 })
  await choose(elena, 6)
  await elena.getByText("5 riconosciute su 6, controlla i nomi").waitFor()
  await expect.poll(() => values(elena)).toEqual(["Basilico", "Monstera", "Hoya kerrii", "Sansevieria", "Basilico 2", ""])
  await elena.getByText("Non mangiare una pianta solo perché l'app la riconosce.").waitFor()
  await elena.getByText("Nomi dalle foto: Pl@ntNet").waitFor()
  // what it was not sure of is there to be chosen
  await button(elena, "Non la riconosco. Cerca il nome").click()
  const sheet = elena.getByRole("dialog", { name: "Che pianta è?" })
  await sheet.getByRole("heading", { name: "Dalla foto" }).waitFor()
  await sheet.getByRole("button", { name: "Rosa canina" }).click()
  await finish(elena)
  expect(await plant("Sansevieria")).toMatchObject({ species: "Dracaena trifasciata", type: "succulent", wild: null })
  expect(await plant("Hoya kerrii")).toMatchObject({ species: "Hoya kerrii", type: "climber", wild: "w" })
  expect((await plants()).filter((p) => p.species === "Rosa canina").length).toBe(1)
  // the photo that left is the one of the plant, as this phone made it small
  const all = await plants()
  for (const [i, name] of ["Basilico", "Monstera", "Hoya kerrii", "Sansevieria", "Basilico 2"].entries())
    expect(Buffer.from(await (await elena.request.get(`/api/photo/${all.find((p) => p.name === name)!.photo}`)).body()).equals(house.photos[i]!), name).toBe(true)
  expect(house.photos.length).toBe(6)
})

test("a name written or chosen while it looks is not replaced", async () => {
  const go = hold()
  house.names.push({ "Mentha spicata": 0.9 }, { "Mentha spicata": 0.9 }, { "Mentha spicata": 0.9 })
  await choose(elena, 3)
  expect(await names(elena).nth(0).getAttribute("placeholder")).toBe("Cerco il nome")
  await names(elena).nth(0).fill("Salvia"); await names(elena).nth(0).press("Tab")
  await names(elena).nth(1).fill("La verde di Ugo"); await names(elena).nth(1).press("Tab")
  go()
  await expect.poll(() => values(elena)).toEqual(["Salvia", "La verde di Ugo", "Menta"])
  await finish(elena)
  expect(await plant("Salvia")).toMatchObject({ species: "Salvia officinalis" })
  expect(await plant("La verde di Ugo")).toMatchObject({ species: "Mentha spicata", type: "herb" })
})

test("a plant that is not in the list is shown by its scientific name all the same", async () => {
  house.names.push({ "Aphelandra nonesistente": 0.9 })
  await choose(elena, 1)
  await button(elena, "Aphelandra nonesistente").waitFor()
  await expect.poll(() => values(elena)).toEqual(["Aphelandra nonesistente"])
  await drop(elena)
})

test("a name corrected by hand is another plant, also of the same genus; the genus alone changes nothing", async () => {
  house.names.push({ "Solanum lycopersicum": 0.9 }, { "Salvia rosmarinus": 0.9 }, { "Ficus benjamina": 0.9 }, { "Hoya kerrii": 0.9 }, { "Rosa canina": 0.9 }, { "Dracaena reflexa": 0.9 })
  await choose(elena, 6)
  await elena.getByText("6 riconosciute su 6, controlla i nomi").waitFor()
  for (const [i, name] of ["Patata", "Salvia", "Fico", "Hoya", "Rosa", "Sansevieria"].entries()) { await names(elena).nth(i).fill(name); await names(elena).nth(i).press("Tab") }
  for (const [i, species] of ["Solanum tuberosum", "Salvia officinalis", "Ficus carica", "Hoya kerrii", "Rosa canina", "Dracaena trifasciata"].entries()) expect(await elena.locator(".what").nth(i).textContent()).toBe(species)
  await drop(elena)
})

test("no more names for today, no key, nobody answers: it says why, and one goes on by hand", async () => {
  house.names.push(429)
  await choose(elena, 1)
  await elena.getByText("Per oggi le foto da riconoscere sono finite. Cerca i nomi o scrivili.").waitFor()
  await elena.getByText("Scrivi i nomi. Quello che non sai, lascialo vuoto.").waitFor()
  // back later: it asks again
  house.names.push(500)
  await elena.goto("/add/names")
  await elena.getByText("Chi trova i nomi non risponde. Cercali o scrivili.").waitFor()
  await elena.route("**/api/recognise", (r) => r.fulfill({ status: 503, json: { error: "no-names" } }))
  await elena.goto("/add/names")
  await elena.getByRole("alert").waitFor()
  await elena.unroute("**/api/recognise")
  await names(elena).fill("Aloe"); await names(elena).press("Tab")
  await finish(elena)
  expect(await plant("Aloe")).toMatchObject({ species: "Aloe vera", type: "succulent" })
})

test("no plant in the photo is said, and is not asked again", async () => {
  await choose(elena, 1)
  await button(elena, "Non la riconosco. Cerca il nome").waitFor()
  await elena.goto("/add/names"); await names(elena).waitFor(); await elena.waitForTimeout(300)
  expect(house.photos.length).toBe(1)
  await drop(elena)
})

test("the network goes after two of four: the others are asked when it is back", async () => {
  const { page, context } = await house.person("Bruno")
  house.names.push({ "Ocimum basilicum": 0.9 }, { "Mentha spicata": 0.9 }, { "Thymus vulgaris": 0.9 }, { "Salvia officinalis": 0.9 })
  let n = 0
  await context.route("**/api/recognise", (r) => (n++ < 2 ? r.continue() : r.abort()))
  await choose(page, 4)
  await page.getByText("Senza rete. I nomi arrivano quando torna.").waitFor()
  expect((await values(page)).filter(Boolean).length).toBe(2)
  await context.unroute("**/api/recognise")
  await page.evaluate(() => dispatchEvent(new Event("online")))
  await expect.poll(async () => (await values(page)).filter(Boolean).length).toBe(4)
  await page.getByText("4 riconosciute su 4, controlla i nomi").waitFor()
  expect(await page.getByText("Senza rete. I nomi arrivano quando torna.").count()).toBe(0)
  await drop(page)
})

test("closed while it looks: opened again it goes on, on any screen", async () => {
  const { page, context } = await house.person("Marta"), go = hold()
  // moving on may interrupt it once more, and then it asks a third time
  house.names.push({ "Ocimum basilicum": 0.9 }, { "Lavandula angustifolia": 0.9 }, { "Lavandula angustifolia": 0.9 })
  await choose(page, 1)
  await expect.poll(() => house.photos.length).toBe(1)
  await page.close(); go()
  const again = await context.newPage()
  await again.goto("/")
  await expect.poll(() => house.photos.length).toBe(2)
  await again.goto("/add/names")
  await expect.poll(() => values(again)).toEqual(["Lavanda"])
  await drop(again)
})

test("added before the names came: they find the plant in the home, unless someone told it meanwhile", async () => {
  const go = hold()
  // the second is not even asked: by then someone told it
  house.names.push({ "Ficus lyrata": 0.9 }, { "Monstera deliciosa": 0.9 })
  await choose(elena, 3)
  await names(elena).nth(2).fill("Il regalo di Pia"); await names(elena).nth(2).press("Tab")
  await finish(elena)
  await row(elena, "Pianta 1").waitFor()
  const second = (await plant("Pianta 2")) as unknown as { id: string }
  await tell(elena, { table: "plant", id: second.id, set: { species: "Aloe vera", type: "succulent", name: "Quella grassa" } }); await look(elena)
  go()
  await expect.poll(async () => (await plants()).find((p) => p.species === "Ficus lyrata")?.name).toBe((await import("../../src/names/it.ts")).default["Ficus lyrata"].split("|")[0])
  await expect.poll(() => plant("Il regalo di Pia")).toMatchObject({ species: "Monstera deliciosa" })
  expect(await plant("Quella grassa")).toMatchObject({ species: "Aloe vera" })
  expect(await plant("Pianta 1")).toBeUndefined()
  expect(house.photos.length).toBe(2)
})

test("a name that arrives while the plants are being written is not lost", async () => {
  const go = hold()
  house.names.push({ "Lavandula angustifolia": 0.9 })
  await choose(elena, 1)
  await expect.poll(() => house.photos.length).toBe(1)
  await button(elena, "Avanti").click(); await button(elena, "Aggiungi la pianta").waitFor()
  // something else keeps the phone's copy busy
  await elena.evaluate(() => new Promise<void>((ready) => {
    const asked = indexedDB.open("potsy")
    asked.onsuccess = () => {
      const t = asked.result.transaction(["plant"], "readwrite"), until = Date.now() + 1500
      const turn = () => { const r = t.objectStore("plant").count(); r.onsuccess = () => { if (Date.now() < until) turn() } }
      t.oncomplete = () => { asked.result.close() }
      turn(); ready()
    }
  }))
  const told = elena.waitForResponse("**/api/recognise")
  await button(elena, "Aggiungi la pianta").click()
  go(); await told
  expect(new URL(elena.url()).pathname).toBe("/add/where")
  await elena.waitForURL("**/plants")
  await expect.poll(async () => (await plants()).filter((p) => p.species === "Lavandula angustifolia").length).toBe(1)
  expect(house.photos.length).toBe(1)
})

test("photos of plants that were told or removed are not sent, and without names it does not ask at every opening", async () => {
  const { page, context } = await house.person("Pia")
  let asked = 0
  await context.route("**/api/recognise", (r) => { asked++; return r.fulfill({ status: 503, json: { error: "no-names" } }) })
  await choose(page, 3)
  await page.getByRole("alert").waitFor()
  for (const [i, name] of ["Prima di Pia", "Seconda di Pia", "Terza di Pia"].entries()) { await names(page).nth(i).fill(name); await names(page).nth(i).press("Tab") }
  await finish(page)
  const at = async (name: string) => (await plant(name) as unknown as { id: string }).id
  await tell(page, { table: "plant", id: await at("Prima di Pia"), set: { species: "Aloe vera", type: "succulent" } }, { table: "plant", id: await at("Seconda di Pia"), set: { removed: 1 } })
  await look(page)
  asked = 0
  for (let i = 0; i < 3; i++) { await page.goto("/"); await page.locator("nav").waitFor(); await page.waitForTimeout(300) }
  expect(asked).toBe(0)
  // half a day later it tries again: only for the one nobody told
  await context.unroute("**/api/recognise")
  house.names.push({ "Monstera deliciosa": 0.9 })
  await context.clock.install({ time: Date.now() + 13 * 3_600_000 })
  await page.goto("/")
  await expect.poll(async () => (await plant("Terza di Pia"))?.species).toBe("Monstera deliciosa")
  expect(house.photos.length).toBe(1)
})

test("a plant already in the home is recognised from its photo", async () => {
  const { page } = await house.person("Sara")
  // its photo was taken on another phone
  const { id, photo } = (await plant("Quella grassa")) as unknown as { id: string; photo: string }
  await page.goto(`/plant/${id}/edit`)
  await page.getByRole("button", { name: /^Che pianta è\?/ }).click()
  const sheet = page.getByRole("dialog", { name: "Che pianta è?" })
  house.names.push(500, { "Aloe arborescens": 0.8 })
  await button(page, "Riconosci dalla foto").click()
  await sheet.getByText("Chi trova i nomi non risponde. Cercali o scrivili.").waitFor()
  await button(page, "Riconosci dalla foto").click()
  await sheet.getByRole("button", { name: /Aloe arborescens/ }).click()
  await button(page, "Salva").click(); await page.getByRole("heading", { name: "Quella grassa" }).waitFor(); await sent(page)
  expect(await plant("Quella grassa")).toMatchObject({ species: "Aloe arborescens", photo })
  // without a photo there is nothing to ask
  const bare = crypto.randomUUID()
  await tell(page, add("plant", { name: "Senza foto", pot: "small" }, bare)); await look(page)
  await page.goto(`/plant/${bare}/edit`); await page.getByRole("button", { name: /^Che pianta è\?/ }).click(); await sheet.waitFor()
  expect(await button(page, "Riconosci dalla foto").count()).toBe(0)
})
