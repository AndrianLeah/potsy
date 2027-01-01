import type { BrowserContext, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Exchange } from "../../shared/types.ts"
import { add, button, cut, type House, look, openHouse, rejoin, sent, tell } from "./house.ts"

const DAY = 86_400_000, NOW = Date.now(), id = () => crypto.randomUUID(), room = id(), garden = id(), pothos = id(), fern = id(), tomatoes = id(), roses = id()
let house: House, elena: Page, context: BrowserContext, errors: string[]
beforeAll(async () => {
  house = await openHouse()
  ;({ page: elena, context, errors } = await house.person("Elena"))
  await tell(elena, add("place", { name: "Soggiorno", kind: "room", position: 1 }, room), add("place", { name: "Orto", kind: "garden", position: 2 }, garden),
    add("plant", { name: "Potos", type: "tropical", species: "Epipremnum aureum", place: room, pot: "medium" }, pothos), add("plant", { name: "Felce", type: "fern", species: "Nephrolepis exaltata", place: room, pot: "medium" }, fern),
    add("plant", { name: "Pomodori", type: "fruitveg", species: "Solanum lycopersicum", place: garden, pot: "ground" }, tomatoes), add("plant", { name: "Rosa", type: "shrub", species: "Rosa", place: garden, pot: "ground" }, roses),
    ...(["watered", "moist", "moist", "moist", "moist"] as const).map((kind, i) => add("answer", { plant: pothos, kind, at: NOW - (40 - i * 4) * DAY })))
  await look(elena)
}, 60_000)
afterAll(async () => { expect(errors).toEqual([]); await house?.close() })

/** A button by the first of its words: some have a second line. */
const press = (p: Page, name: string) => p.getByRole("button").filter({ has: p.getByText(name, { exact: true }) }).or(button(p, name)).first().click()
const heading = (p: Page, name: string) => p.getByRole("heading", { name, exact: true }).waitFor()
const row = (p: Page, text: string) => p.locator(".row").filter({ hasText: text })
/** What has only just come under the finger does not count yet. */
const settle = (p: Page) => p.waitForTimeout(600)
const answers = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as Exchange).rows.answer.filter((a) => ["trouble", "better", "same", "cured"].includes(a.kind) && !a.undone).sort((a, b) => a.at - b.at)
const notes = async () => { await sent(elena); return (await answers()).map((a) => `${a.kind} ${a.note}`) }
/** Nothing of before is left: each test begins with plants that are well. */
const clear = async () => { await sent(elena); const all = await answers(); if (all.length) await tell(elena, ...all.map((a) => ({ table: "answer", id: a.id, set: { undone: 1 } }))); await look(elena) }
/** Through the questions, one word after the other. */
const through = async (...words: string[]) => { for (const w of words) { await press(elena, w); await settle(elena) } }

test("from all the signs one sees, and two questions, to the likeliest cause and why", async () => {
  await elena.goto(`/plant/${pothos}`)
  await elena.getByRole("link").filter({ hasText: "Qualcosa non va?" }).click()
  await heading(elena, "Che cosa vedi?")
  for (const sign of ["Gialle", "Cadono", "Moscerini dalla terra"]) await press(elena, sign)
  expect(await elena.getByRole("button", { pressed: true }).allTextContents()).toEqual(["Gialle", "Cadono", "Moscerini dalla terra"])
  await press(elena, "Continua con 3 segni")
  await heading(elena, "Com'è la terra?"); await elena.getByText("Domanda 1, al massimo 3").waitFor(); await settle(elena)
  await press(elena, "Bagnata")
  await heading(elena, "Come sono le radici?"); await elena.getByText("Domanda 2, al massimo 3").waitFor(); await settle(elena)
  await press(elena, "Chiare e sode")
  await heading(elena, "Troppa acqua")
  await elena.getByText("Foglie: gialle, cadono. Insetti: moscerini dalla terra. Terra: bagnata. La terra era ancora umida 4 volte su 5.").waitFor()
  await elena.getByText("Solleva il vaso: è pesante, e nel sottovaso c'è acqua.").waitFor()
  await row(elena, "Moscerini della terra").getByText("Vivono nella terra bagnata: passano con la stessa cura.").waitFor()
  // the others are a line each until tapped
  const other = elena.locator("button[aria-expanded]").first()
  expect(await elena.getByText("Perché lo penso").count()).toBe(1)
  await other.click()
  await expect.poll(() => elena.getByText("Perché lo penso").count()).toBe(2)
  await other.click()
  await expect.poll(() => elena.getByText("Perché lo penso").count()).toBe(1)
  // nothing is noted until a cure begins
  expect(await notes()).toEqual([])
})

test("back is one step at a time, and what was ticked is still there", async () => {
  await elena.goBack(); await heading(elena, "Come sono le radici?")
  await elena.goBack(); await heading(elena, "Com'è la terra?")
  await elena.goBack(); await heading(elena, "Che cosa vedi?")
  expect(await elena.getByRole("button", { pressed: true }).count()).toBe(3)
  await press(elena, "Cadono")
  await press(elena, "Continua con 2 segni")
  await heading(elena, "Com'è la terra?")
  await elena.goBack(); await elena.goBack()
  await elena.waitForURL((u) => u.pathname === `/plant/${pothos}`)
})

test("none of these: others, and then it says that it does not know", async () => {
  await elena.goto(`/plant/${pothos}/help?see=mould&said=greyfur`)
  await heading(elena, "Muffa grigia"); await settle(elena)
  for (let i = 0; i < 6 && !(await elena.getByRole("heading", { name: "Non lo so", exact: true }).count()); i++) { await press(elena, "Nessuna di queste"); await settle(elena) }
  await heading(elena, "Non lo so"); await elena.getByText("Chiedi a un vivaio").waitFor()
  await press(elena, "Cambia")
  await heading(elena, "Che cosa vedi?")
  expect(await elena.getByRole("button", { pressed: true }).allTextContents()).toEqual(["Muffa"])
  expect(await notes()).toEqual([])
})

test("a tomato has signs of its own, and blight does not wait", async () => {
  await elena.goto(`/plant/${tomatoes}/help`)
  await heading(elena, "Frutti")
  expect(await elena.getByRole("button", { name: "Cotone bianco" }).count()).toBe(0)
  await through("Macchie", "Strisce scure sul fusto", "Continua con 2 segni", "Sembrano bagnate")
  while (await elena.getByText(/^Domanda \d(, al massimo| di) \d$/).count()) await through("Bianca")
  await heading(elena, "Peronospora"); await elena.getByText("La più probabile, e fa in fretta").waitFor()
})

test("what is no trouble has no cure, and a beetle under control is to be reported", async () => {
  await elena.goto(`/plant/${tomatoes}`); await elena.getByRole("link").filter({ hasText: "Qualcosa non va?" }).click()
  await through("Arricciate", "Continua con 1 segno", "Le più vecchie, in basso", "Appena umida")
  await heading(elena, "Va bene così")
  await press(elena, "Bene"); await elena.waitForURL((u) => u.pathname === `/plant/${tomatoes}`)
  await elena.goto(`/plant/${roses}/help?see=beetle&said=tufts`)
  await heading(elena, "Coleottero giapponese?"); await button(elena, "Come segnalarlo").waitFor(); await settle(elena)
  await press(elena, "Non è lui"); await heading(elena, "Che cosa può essere")
  expect(await notes()).toEqual([])
})

test("the cure: each step with its day, done with one tap and taken back with another", async () => {
  await elena.goto(`/plant/${pothos}`)
  await elena.getByRole("link").filter({ hasText: "Qualcosa non va?" }).click()
  await through("Gialle", "Continua con 1 segno")
  while (await elena.getByText(/^Domanda \d(, al massimo| di) \d$/).count()) await press(elena, (await elena.getByText("Bagnata", { exact: true }).count()) ? "Bagnata" : (await elena.getByText("Chiare e sode").count()) ? "Chiare e sode" : "Vecchie e giovani").then(() => settle(elena))
  await press(elena, "Comincia la cura")
  await heading(elena, "Troppa acqua"); await heading(elena, "Oggi"); await heading(elena, "Tra una settimana"); await heading(elena, "Tra 2 settimane")
  await elena.getByText("Può restare dov'è: non si attacca.").waitFor()
  const first = (await notes())[0]!
  expect(first).toMatch(/^trouble yellow\..*wetsoil.*\.wet$/)
  await settle(elena)
  const saucer = row(elena, "Svuota il sottovaso")
  await saucer.getByRole("button").click(); await saucer.getByText("Fatto, oggi").waitFor()
  expect(await notes()).toEqual([first, "cured wet.saucer"]); await settle(elena)
  await saucer.getByRole("button").click(); await saucer.getByText("E guarda che i fori siano liberi").waitFor()
  expect(await notes()).toEqual([first])
  // what is to come, and what is only to be read, has nothing to tap
  expect(await row(elena, "Guarda le radici").getByRole("button").count()).toBe(0); expect(await row(elena, "Non bagnarla").getByRole("button").count()).toBe(0)
  // back goes to the plant, not through the questions again
  await elena.goBack(); await elena.waitForURL((u) => u.pathname === `/plant/${pothos}`)
  await row(elena, "In cura: troppa acqua").getByText(/^Prossimo passo: /).waitFor()
  await elena.getByRole("link").filter({ hasText: "Qualcos'altro non va?" }).waitFor()
})

test("on the same day it was not this: taken back, and on with the others", async () => {
  await elena.goto(`/plant/${pothos}`); await row(elena, "In cura: troppa acqua").getByRole("link").click()
  await heading(elena, "Troppa acqua"); await settle(elena)
  await press(elena, "Non era questo")
  await heading(elena, "Che cosa può essere")
  expect(await elena.getByRole("heading", { name: "Troppa acqua" }).count()).toBe(0)
  expect(await notes()).toEqual([])
  await elena.goBack(); await elena.waitForURL((u) => u.pathname === `/plant/${pothos}`)
})

test("a pest: four times, a week apart, and the plants beside it", async () => {
  await clear(); await elena.goto(`/plant/${pothos}/help?see=webs&said=crawl`)
  await heading(elena, "Ragnetto rosso"); await settle(elena)
  await press(elena, "Comincia la cura")
  await heading(elena, "Ogni settimana, 4 volte"); await elena.getByText("Guarda quelle vicine: Felce", { exact: true }).waitFor(); await heading(elena, "Quando lasciar perdere")
  await elena.goto("/")
  const today = row(elena, "Potos: sciacqua le foglie")
  await today.getByText("Ragnetto rosso, 1ª volta su 4").waitFor()
  await today.getByRole("button").click(); await today.getByText("Fatto", { exact: true }).waitFor(); await settle(elena)
  // taken back, and done again
  await today.getByRole("button", { name: /^Annulla/ }).click(); await today.getByText("Ragnetto rosso, 1ª volta su 4").waitFor(); await settle(elena)
  await today.getByRole("button").click(); await today.getByText("Fatto", { exact: true }).waitFor()
  expect(await notes()).toEqual(["trouble webs.crawl.mites", "cured mites.rinse"])
  await elena.goto("/"); await heading(elena, "Oggi"); expect(await today.count()).toBe(0)
  await elena.goto(`/plant/${pothos}`); await row(elena, "In cura: ragnetto rosso").getByText(/^Prossimo passo: .+, fatto 1 volta su 4$/).waitFor()
  // not a clock that stands still: Vue ignores a tap of the same moment in which its row was drawn
  await context.clock.setSystemTime(Date.now() + 7 * DAY)
  await elena.goto("/"); await today.getByText("Ragnetto rosso, 2ª volta su 4").waitFor()
  await today.getByRole("link").click(); await heading(elena, "Ragnetto rosso"); await elena.getByText("Fatto 1 volta su 4").waitFor()
})

test("two troubles at once: each is asked about in its turn, and better ends only that one", async () => {
  await clear()
  await tell(elena, add("answer", { plant: pothos, kind: "trouble", note: "yellow.wetsoil.wet", at: NOW - 15 * DAY }), add("answer", { plant: pothos, kind: "trouble", note: "webs.crawl.mites", at: NOW - 2 * DAY }), add("answer", { plant: pothos, kind: "cured", note: "mites.rinse", at: NOW - 2 * DAY }))
  await context.clock.setSystemTime(NOW + 60_000); await elena.goto(`/plant/${pothos}`)
  await row(elena, "In cura: troppa acqua").waitFor(); await row(elena, "In cura: ragnetto rosso").waitFor()
  await elena.goto("/"); const ask = row(elena, "Potos sta meglio?")
  await ask.getByText(/^Troppa acqua, dal /).waitFor()
  await ask.getByRole("link").click(); await heading(elena, "Potos sta meglio?"); await settle(elena)
  await press(elena, "Sta meglio")
  await elena.waitForURL((u) => u.pathname === "/")
  await expect.poll(async () => (await notes()).at(-1)).toBe("better wet")
  await elena.goto(`/plant/${pothos}`); await row(elena, "In cura: ragnetto rosso").waitFor(); expect(await row(elena, "In cura: troppa acqua").count()).toBe(0)
})

test("ticking a sign far down leaves the page where it is, and the next page begins at its top", async () => {
  await clear(); await elena.goto(`/plant/${pothos}/help`); await heading(elena, "Che cosa vedi?")
  const last = elena.getByRole("button", { name: "Moscerini dalla terra", exact: true }), at = () => elena.evaluate(() => Math.round(scrollY))
  await elena.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); const before = await at(); expect(before).toBeGreaterThan(50)
  await last.click(); await elena.waitForURL("**/help?on=gnats"); await settle(elena); expect(await at()).toBeGreaterThanOrEqual(before)
  await last.click(); await elena.waitForURL("**/help"); await settle(elena); expect(await at()).toBeGreaterThan(50)
  await last.click(); await press(elena, "Continua con 1 segno"); await elena.waitForURL("**/help?see=gnats*"); await settle(elena); expect(await at()).toBe(0)
})

test("insects that are there too have a cure of their own, beside the first", async () => {
  await clear(); await elena.goto(`/plant/${pothos}/help?see=yellow.cotton&said=wetsoil.firm`)
  await heading(elena, "Troppa acqua"); await settle(elena)
  await row(elena, "Cocciniglia cotonosa").getByRole("button").click(); await row(elena, "In cura: cocciniglia cotonosa").waitFor(); await settle(elena)
  await press(elena, "Comincia la cura"); await heading(elena, "Tra una settimana")
  expect(await notes()).toEqual(["trouble cotton.mealybugs", "trouble yellow.cotton.wetsoil.firm.wet"])
  // the one already in treatment goes on from where it was
  await elena.goto(`/plant/${pothos}/help?see=cotton`); await heading(elena, "Cocciniglia cotonosa"); await settle(elena); await press(elena, "Comincia la cura"); await heading(elena, "Ogni settimana, 4 volte")
  expect(await notes()).toHaveLength(2)
})

test("still the same goes on with the next cause, without asking again what was seen; so does worse", async () => {
  await clear()
  await tell(elena, add("answer", { plant: pothos, kind: "trouble", note: "yellow.wetsoil.firm.wet", at: NOW - 15 * DAY }))
  await context.clock.setSystemTime(NOW + 120_000); await elena.goto("/")
  await row(elena, "Potos sta meglio?").getByRole("button", { name: "Come prima" }).click()
  await heading(elena, "Allora forse è altro"); await elena.getByText("Adesso la più probabile").waitFor()
  await elena.getByText(/^Troppa acqua: l'hai curata/).waitFor()
  expect(await elena.getByRole("heading", { name: "Troppa acqua" }).count()).toBe(0)
  expect((await notes()).at(-1)).toBe("same wet")
  // what did not help is not offered again either when the signs are ticked anew
  await elena.goto(`/plant/${pothos}/help?see=yellow&said=wetsoil.firm`)
  while (await elena.getByText(/^Domanda \d(, al massimo| di) \d$/).count()) await through("Vecchie e giovani")
  await heading(elena, "Che cosa può essere")
  expect(await elena.getByText("Troppa acqua").count()).toBe(0)
  await tell(elena, add("answer", { plant: fern, kind: "trouble", note: "tips.heater.air", at: NOW - 15 * DAY })); await elena.goto(`/today/${fern}/help?better=air`)
  await heading(elena, "Felce sta meglio?"); await settle(elena); await press(elena, "Sta peggio")
  await heading(elena, "Allora forse è altro"); await elena.getByText("Intanto tienila lontana dalle altre e guarda le radici.").waitFor()
})

test("a note of the version before still opens", async () => {
  await clear()
  await tell(elena, add("answer", { plant: pothos, kind: "trouble", note: "yellow.all.wet", at: NOW - 15 * DAY }))
  await elena.goto("/"); await row(elena, "Potos sta meglio?").getByRole("button", { name: "Come prima" }).click()
  await heading(elena, "Allora forse è altro")
})

test("from the insects found on Today to their signs first", async () => {
  await clear(); await elena.goto(`/today/${pothos}/help?part=insects`)
  await expect.poll(() => elena.locator("section h2").first().textContent()).toBe("Insetti")
  await press(elena, "Ragnatele"); await expect.poll(() => elena.locator("section h2").first().textContent()).toBe("Insetti")
})

test("on a computer the causes stand side by side, each with its check", async () => {
  await elena.setViewportSize({ width: 1280, height: 832 })
  await elena.goto(`/plant/${pothos}/help?see=yellow.fall&said=wetsoil.firm`); await heading(elena, "Troppa acqua")
  const all = await elena.locator(".causes > section").evaluateAll((s) => s.map((e) => Math.round(e.getBoundingClientRect().top)))
  expect(all.length).toBe(3); expect(new Set(all).size).toBe(1)
  expect(await elena.getByText("Per esserne sicuri").count()).toBe(3)
  await elena.setViewportSize({ width: 390, height: 844 })
})

test("without a network it works from the signs to the cure", async () => {
  await clear(); await elena.goto("/"); await elena.waitForTimeout(2500)
  await elena.evaluate(() => navigator.serviceWorker.ready.then(() => 0)); await cut(context)
  await elena.goto(`/plant/${pothos}`); await elena.getByRole("link").filter({ hasText: "Qualcosa non va?" }).click()
  await through("Cotone bianco", "Continua con 1 segno"); await heading(elena, "Cocciniglia cotonosa"); await press(elena, "Comincia la cura")
  await heading(elena, "Ogni settimana, 4 volte")
  await rejoin(context); await elena.goto(`/plant/${pothos}`)
  await expect.poll(notes).toEqual(["trouble cotton.mealybugs"])
})

test("after a new version the part that loads apart opens by loading the app again, once", async () => {
  await elena.evaluate(() => { sessionStorage.clear() })
  let times = 0
  const { page, context: other } = await house.person("Ugo")
  await other.route("**/assets/Trouble-*.js", async (r) => { times++; await (times === 1 ? r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html>" }) : r.continue()) })
  await other.addInitScript(() => { Object.defineProperty(navigator, "serviceWorker", { value: undefined }) })
  await page.goto(`/plant/${pothos}/help`); await heading(page, "Che cosa vedi?")
  expect(times).toBe(2)
  await other.close()
})
