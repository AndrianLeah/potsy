// The screen for every day: what to check, one tap for each plant.
import type { Locator, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { dayNumber, localTime } from "../../shared/day.ts"
import type { Answer, Exchange } from "../../shared/types.ts"
import { add, button, type House, look, openHouse, sent, tab, tell, town } from "./house.ts"

let house: House, elena: Page, bruno: Page
const HOUR = 3_600_000, DAY = 24 * HOUR, ago = (days: number) => Date.now() - days * DAY
const sud = crypto.randomUUID(), sala = crypto.randomUUID(), ids: Record<string, string> = {}
const plant = (name: string, place: string | null, more: object = {}) => add("plant", { name, pot: "medium", place, ...more }, (ids[name] = crypto.randomUUID()))
const answer = (name: string, kind: string, days: number) => add("answer", { plant: ids[name], kind, at: ago(days) })
/** Timo drinks every seven days, always at nine: whatever the time now, it is due tomorrow. */
const weekly = () => { const nine = dayNumber(localTime(new Date(), "Europe/Rome").day) * DAY + 8 * HOUR; return [2, 9, 16, 23, 30, 37].map((n) => add("answer", { plant: ids.Timo, kind: "watered", at: nine - n * DAY })) }
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await town(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

const row = (p: Page, title: string): Locator => p.locator(".row").filter({ has: p.getByText(title, { exact: true }) })
const names = (p: Page) => p.locator("section .row b").allTextContents()
const watered = (p: Page, name: string) => button(p, `Annaffiata, ${name}`), moist = (p: Page, name: string) => button(p, `Ancora umida, ${name}`)
const all = async (): Promise<Answer[]> => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as Exchange).rows.answer.filter((a) => !a.undone)
const of = async (name: string) => (await all()).filter((a) => a.plant === ids[name] && a.at > Date.now() - HOUR).map((a) => a.kind)

test("the first day: no plants, and the way to add them", async () => {
  await elena.getByRole("heading", { name: "Oggi", exact: true }).waitFor()
  await elena.getByText("Ancora nessuna pianta").waitFor()
  await button(elena, "Cerca il nome").click()
  await elena.waitForURL("**/add")
  await tab(elena, "Oggi").click()
  await button(elena, "Fotografa le piante").waitFor()
})

test("what is due, by place: the likely ones first, then by name, and nothing that can wait", async () => {
  await tell(elena, add("place", { name: "Balcone sud", kind: "balcony", rain: 1, position: 1 }, sud), add("place", { name: "Soggiorno", kind: "room", position: 2 }, sala),
    plant("Basilico", sud), plant("Salvia", sud), plant("Alloro", sud), plant("Potos", sala), plant("Ficus", sala), plant("Pilea", sala), plant("Timo", sala), plant("Aloe", null))
  await tell(elena, answer("Basilico", "watered", 30), answer("Salvia", "watered", 25), answer("Potos", "watered", 40), answer("Pilea", "watered", 2), ...weekly(), answer("Ficus", "watered", 12), answer("Ficus", "moist", 5))
  await look(elena)
  await elena.getByText("6 piante da controllare").waitFor()
  expect(await elena.locator("h2").allTextContents()).toEqual(["Balcone sud", "Soggiorno", "Senza posto", "Domani"])
  expect(await names(elena)).toEqual(["Basilico", "Salvia", "Alloro", "Potos", "Ficus", "Aloe", "Timo"])
  await row(elena, "Basilico").getByText("Sarà asciutta").waitFor()
  await row(elena, "Alloro").getByText("Forse asciutta").waitFor()
  await row(elena, "Timo").getByText("Soggiorno").waitFor()
  expect(await row(elena, "Timo").getByRole("button").count()).toBe(0)
})

test("one tap answers: the row stays where it is, with its mark and the way back", async () => {
  await watered(elena, "Salvia").click()
  await row(elena, "Salvia").getByText("Annaffiata adesso").waitFor()
  await row(elena, "Salvia").locator(".sprout").waitFor()
  await elena.getByText("5 piante da controllare").waitFor()
  await moist(elena, "Potos").click()
  await row(elena, "Potos").getByText(/^Da controllare /).waitFor()
  await row(elena, "Potos").locator(".nap").waitFor()
  await elena.getByText("4 piante da controllare").waitFor()
  expect((await names(elena)).slice(0, 6)).toEqual(["Basilico", "Salvia", "Alloro", "Potos", "Ficus", "Aloe"])
  await expect.poll(() => of("Salvia")).toEqual(["watered"])
  await button(elena, "Annulla, Salvia").click()
  await watered(elena, "Salvia").waitFor()
  await elena.getByText("5 piante da controllare").waitFor()
  await expect.poll(() => of("Salvia")).toEqual([])
})

test("a double tap is one answer, and it stays", async () => {
  await watered(elena, "Salvia").dblclick()
  await button(elena, "Annulla, Salvia").waitFor()
  await elena.waitForTimeout(700)
  await sent(elena)
  expect(await of("Salvia")).toEqual(["watered"])
  // whoever moves with the keyboard finds the way back under their fingers
  await watered(elena, "Alloro").focus()
  await elena.keyboard.press("Enter")
  await expect.poll(() => elena.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Annulla, Alloro")
  await elena.waitForTimeout(550)
  await elena.keyboard.press("Enter")
  await watered(elena, "Alloro").waitFor()
})

test("a double tap on 'Undo' only takes the answer back, though a button appears right there", async () => {
  await moist(elena, "Basilico").click()
  await elena.waitForTimeout(550)
  await button(elena, "Annulla, Basilico").dblclick()
  await watered(elena, "Basilico").waitFor()
  await elena.waitForTimeout(300)
  await sent(elena)
  expect(await of("Basilico")).toEqual([])
})

test("a double tap never leaves the list, not even where the row gets shorter", async () => {
  const { page } = await house.person("Pia", { more: { viewport: { width: 360, height: 800 } } })
  for (const [p, tap, name] of [[elena, moist, "Alloro"], [page, watered, "Basilico"]] as const) {
    await tap(p, name).dblclick()
    await p.waitForTimeout(300)
    expect(new URL(p.url()).pathname).toBe("/")
    await button(p, `Annulla, ${name}`).click()
    await sent(p)
  }
  await look(elena)
  await elena.getByText("4 piante da controllare").waitFor()
})

test("the other phone sees who did it", async () => {
  await sent(elena)
  bruno = (await house.person("Bruno", { kind: "iphone" })).page
  await row(bruno, "Salvia").getByText("Annaffiata, Elena").waitFor()
  await bruno.getByText("4 piante da controllare").waitFor()
})

test("an answer that comes from another phone: nothing jumps here, and the tap that was on its way does not take it back", async () => {
  const moved = bruno.evaluate(() => new Promise<number>((done) => {
    let n = 0
    const animate = Element.prototype.animate
    // the small animation of a warning passes over the page and moves nothing of it
    Element.prototype.animate = function (...a) { if (!this.closest(".peek")) n++; return animate.apply(this, a) }
    new MutationObserver((_, o) => { const b = document.querySelector<HTMLElement>('[aria-label="Annulla, Basilico"]'); if (b) { o.disconnect(); const before = n; b.click(); setTimeout(() => { Element.prototype.animate = animate; done(before + n) }, 300) } }).observe(document.body, { subtree: true, childList: true })
  }))
  await watered(elena, "Basilico").click()
  await sent(elena); await look(bruno)
  expect(await moved).toBe(0)
  await sent(bruno)
  expect(await of("Basilico")).toEqual(["watered"])
  // and the other way round: taken back there, "Watered" comes under the finger here
  const pressed = bruno.evaluate((name) => new Promise<void>((done) => {
    new MutationObserver((_, o) => { const b = document.querySelector<HTMLElement>(`[aria-label="${name}"]`); if (b) { o.disconnect(); b.click(); setTimeout(done, 300) } }).observe(document.body, { subtree: true, childList: true })
  }), (await watered(elena, "Alloro").getAttribute("aria-label"))!.replace("Alloro", "Basilico"))
  await button(elena, "Annulla, Basilico").click()
  await sent(elena); await look(bruno)
  await pressed; await sent(bruno)
  expect(await of("Basilico")).toEqual([])
})

test("all of a place in one tap: only those still open, and each can be taken back", async () => {
  await tell(bruno, plant("Menta", sud))
  await look(elena)
  const every = elena.getByRole("button", { name: "Tutte annaffiate" })
  // only where more than one is left
  expect(await every.count()).toBe(1)
  await every.click()
  for (const name of ["Basilico", "Alloro", "Menta"]) await button(elena, `Annulla, ${name}`).waitFor()
  await expect.poll(() => every.count()).toBe(0)
  await sent(elena)
  expect([await of("Basilico"), await of("Alloro"), await of("Menta"), await of("Salvia")]).toEqual([["all"], ["all"], ["all"], ["watered"]])
  await elena.waitForTimeout(550)
  await button(elena, "Annulla, Menta").click()
  await watered(elena, "Menta").click()
  await elena.getByText("2 piante da controllare").waitFor()
})

test("the last answer: all done, the little pot flowers, and tomorrow is in sight", async () => {
  const flower = elena.locator(".pot circle[fill='var(--bloom)']")
  expect(await flower.count()).toBe(0)
  await watered(elena, "Ficus").click()
  await watered(elena, "Aloe").click()
  await elena.getByText("Tutto a posto, a domani").waitFor()
  await expect.poll(() => flower.count()).toBe(5)
  await row(elena, "Timo").getByText("Soggiorno").waitFor()
  // nothing of the celebration stays on the page
  await expect.poll(() => elena.locator("#fx svg").count()).toBe(0)
})

test("the plant's page opens from the row and comes back to it", async () => {
  await row(elena, "Timo").getByRole("link").click()
  await elena.getByRole("heading", { name: "Timo" }).waitFor()
  await button(elena, "Indietro").click()
  await elena.getByRole("heading", { name: "Oggi", exact: true }).waitFor()
})

test("cold tonight: it names the plants outside, and done on one phone is done on all", async () => {
  house.sky[0] = { tmin: 1 }; house.sky[1] = { tmin: 1 }
  await town(elena); await look(elena); await look(bruno)
  for (const p of [elena, bruno]) { await p.getByText(/^Stanotte 1\s?°C$/).waitFor(); await p.getByText("Porta dentro o copri: Alloro, Basilico, Menta e Salvia").waitFor() }
  await elena.getByRole("link", { name: "Meteo di Open-Meteo.com" }).waitFor()
  await button(elena, "Fatto").click()
  await expect.poll(() => elena.getByText(/^Stanotte/).count()).toBe(0)
  await sent(elena); await look(bruno)
  await expect.poll(() => bruno.getByText(/^Stanotte/).count()).toBe(0)
  expect((await of("Basilico")).sort()).toEqual(["all", "seen"])
})

test("a double tap on 'Done' does not water the balcony that slides under the finger", async () => {
  const { page } = await house.person("Nora"), me = await page.evaluate(() => (JSON.parse(localStorage.getItem("me")!) as { id: string }).id)
  const terrace = crypto.randomUUID()
  // nothing else above the list
  await tell(page, { table: "member", id: me, set: { remind: 0 } }, add("place", { name: "Altana", kind: "balcony", position: 0 }, terrace), plant("Origano", terrace, { type: "tropical" }), plant("Aneto", terrace, { type: "tropical" }))
  await look(page)
  await page.getByText(/^Stanotte 1/).waitFor()
  await expect.poll(() => page.getByText("Avvisi spenti qui").count()).toBe(0)
  await button(page, "Fatto").dblclick()
  await expect.poll(() => page.getByText(/^Stanotte/).count()).toBe(0)
  await page.waitForTimeout(300); await sent(page)
  expect([await of("Origano"), await of("Aneto")]).toEqual([["seen"], ["seen"]])
  await tell(page, ...["Origano", "Aneto"].map((n) => ({ table: "plant", id: ids[n], set: { removed: 1 } })), { table: "place", id: terrace, set: { removed: 1 } })
  await look(elena)
})

test("strong heat tomorrow has its line", async () => {
  house.sky[0] = {}; house.sky[1] = { tmax: 37 }
  await town(elena); await look(elena)
  await elena.getByText(/^Domani 37/).waitFor()
  await elena.getByText("I vasi fuori asciugano prima: guardali anche domattina").waitFor()
})

test("rain tomorrow says who can wait", async () => {
  house.sky[1] = {}
  // in the night of the day before yesterday, whatever the hour is now: how much light the pot has had since decides the day
  const night = (dayNumber(localTime(new Date(), "Europe/Rome").day) - 2) * DAY + 3 * HOUR
  await tell(elena, plant("Lavanda", sud)); await tell(elena, add("answer", { plant: ids.Lavanda, kind: "watered", at: night }))
  await town(elena); await look(elena)
  await row(elena, "Lavanda").waitFor()
  house.sky[1] = { rain: 14 }
  await town(elena); await look(elena)
  await row(elena, "Piove").getByText("Nessuna fretta per: Lavanda").waitFor()
  expect(await row(elena, "Lavanda").count()).toBe(0)
  house.sky[1] = {}
})

test("nothing due: the next days that have something, no more than two", async () => {
  const { page } = await house.person("Marta")
  await page.clock.setFixedTime(Date.now() + DAY)
  // everything had water the day before
  await tell(elena, ...["Timo", "Lavanda", "Pilea"].map((n) => add("answer", { plant: ids[n], kind: "watered", at: Date.now() })))
  await look(page)
  await page.goto("/")
  await page.getByText("Nessuna pianta ha sete").waitFor()
  await expect.poll(() => page.locator("h2").count()).toBe(2)
})

test("a whole place in one tap, twice, and away at once: one answer each, none lost", async () => {
  const veranda = crypto.randomUUID(), many = Array.from({ length: 8 }, (_, i) => `Geranio ${i + 1}`)
  await tell(elena, add("place", { name: "Veranda", kind: "room", position: 0 }, veranda), ...many.map((n) => plant(n, veranda)))
  await look(elena)
  await elena.locator("section").filter({ has: elena.getByRole("heading", { name: "Veranda" }) }).getByRole("button", { name: "Tutte annaffiate" }).dblclick()
  await tab(elena, "Casa").click()
  await elena.getByRole("heading", { name: "Casa" }).waitFor()
  await elena.waitForTimeout(900)
  await sent(elena)
  expect(await Promise.all(many.map(of))).toEqual(many.map(() => ["all"]))
  await tab(elena, "Oggi").click()
})

test("found moist in the morning, it still says so in the evening", async () => {
  const dawn = new Date(); dawn.setHours(0, 0, 0, 0)
  await tell(elena, plant("Felce", sala)); await tell(elena, add("answer", { plant: ids.Felce, kind: "moist", at: dawn.getTime() - 17 * HOUR }))
  const { page } = await house.person("Vera", { more: { timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone } })
  await page.clock.setFixedTime(dawn.getTime() - HOUR)
  await page.goto("/")
  await button(page, "Annulla, Felce").waitFor()
  expect(await row(page, "Felce").locator(".nap").count()).toBe(1)
})

test("over the free limit of the day it says when the others will see, and goes on", async () => {
  const { page } = await house.person("Sara")
  await page.route("**/api/sync", (r) => r.fulfill({ status: 503, json: { error: "limit" } }))
  await page.evaluate(() => dispatchEvent(new Event("online")))
  await page.getByText(/^Gli altri vedranno dopo le 0?[12]:00$/).waitFor()
  await page.getByText("Il server gratuito ha finito per oggi. Qui funziona tutto").waitFor()
  await page.unroute("**/api/sync")
  // the page Cloudflare itself shows
  await page.route("**/api/sync", (r) => r.fulfill({ status: 429, contentType: "text/html", body: "<html><title>Error 1027</title>This website has been temporarily rate limited</html>" }))
  await page.evaluate(() => dispatchEvent(new Event("online")))
  await page.waitForTimeout(200)
  await page.getByText(/^Gli altri vedranno/).waitFor()
  await page.unroute("**/api/sync")
  await look(page)
  await expect.poll(() => page.getByText(/^Gli altri vedranno/).count()).toBe(0)
})

test("without the reminders on this phone a line leads to them; whoever does not want them is not asked", async () => {
  const { page } = await house.person("Ugo")
  await page.getByText("Avvisi spenti qui").waitFor()
  await button(page, "Come si fa").click()
  await page.waitForURL("**/settings")
  await page.goto("/")
  const me = await page.evaluate(() => (JSON.parse(localStorage.getItem("me")!) as { id: string }).id)
  await tell(page, { table: "member", id: me, set: { remind: 0 } })
  await look(page)
  await expect.poll(() => page.getByText("Avvisi spenti qui").count()).toBe(0)
})

test("an answer is on the screen within 100 ms, and with less motion nothing moves", async () => {
  await tell(elena, ...Array.from({ length: 30 }, (_, i) => plant(`Pianta ${i}`, sala)))
  const { page, errors } = await house.person("Ivo", { more: { reducedMotion: "reduce" } })
  await watered(page, "Pianta 0").waitFor()
  const took = await page.evaluate(() => new Promise<number>((done) => {
    const b = document.querySelector<HTMLElement>('[aria-label="Annaffiata, Pianta 0"]')!, from = performance.now()
    new MutationObserver((_, o) => { if (document.querySelector('[aria-label="Annulla, Pianta 0"]')) { o.disconnect(); requestAnimationFrame(() => { done(performance.now() - from) }) } }).observe(document.body, { subtree: true, childList: true, attributes: true })
    b.click()
  }))
  expect(took).toBeLessThan(100)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  expect(errors).toEqual([])
})

test("a long word of a name is never broken: what can be done goes on a line below it, and stays beside a name that fits", async () => {
  const before = elena.viewportSize()!
  await tell(elena, plant("Schlumbergera russelliana", sala), plant("Felce", sala)); await tell(elena, answer("Schlumbergera russelliana", "watered", 60), answer("Felce", "watered", 60))
  await elena.setViewportSize({ width: 402, height: 874 }); await look(elena); await tab(elena, "Oggi").click()
  const long = row(elena, "Schlumbergera russelliana"), short = row(elena, "Felce").filter({ has: watered(elena, "Felce") }), box = async (l: Locator) => (await l.boundingBox())!
  await watered(elena, "Schlumbergera russelliana").waitFor()
  // on how many lines the first word stands
  expect(await long.locator("b").evaluate((b) => { const word = document.createRange(); word.setStart(b.firstChild!, 0); word.setEnd(b.firstChild!, "Schlumbergera".length); return word.getClientRects().length })).toBe(1)
  expect((await box(long.locator(".act"))).y).toBeGreaterThanOrEqual((await box(long.locator(".words"))).y + (await box(long.locator(".words"))).height)
  expect((await box(short.locator(".act"))).y).toBeLessThan((await box(short.locator(".words"))).y + (await box(short.locator(".words"))).height)
  await elena.setViewportSize(before)
})
