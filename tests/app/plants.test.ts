import type { Page } from "playwright-core"
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest"
import { add, button, type House, look, openHouse, sent, tab, tell } from "./house.ts"

let house: House, elena: Page, bruno: Page
const sud = crypto.randomUUID(), sala = crypto.randomUUID(), ids: Record<string, string> = {}
const HOUR = 3_600_000, DAY = 24 * HOUR, ago = (ms: number) => Date.now() - ms
const plant = (name: string, place: string | null, more = {}) => add("plant", { name, pot: "small", place, ...more }, (ids[name] = crypto.randomUUID()))
const answer = (name: string, kind: string, at: number) => add("answer", { plant: ids[name], kind, at })
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await elena.getByText("Ancora nessuna pianta").waitFor()
  await tell(elena, add("place", { name: "Balcone sud", kind: "balcony", position: 1 }, sud), add("place", { name: "Soggiorno", kind: "room", position: 2 }, sala),
    plant("Rosmarino", sud), plant("Timo cedrino", sud), plant("Basilico", sud), plant("Potos", sala), plant("Ficus", sala), plant("Caffè", sala), plant("Pilea", sala), plant("Aloe", null))
  await tell(elena, answer("Basilico", "watered", ago(4 * DAY)), answer("Basilico", "moist", ago(2 * DAY)), answer("Potos", "watered", ago(9 * DAY)))
  await look(elena)
  bruno = (await house.person("Bruno", { kind: "iphone" })).page
}, 60_000)
beforeEach(async () => { await elena.goto("/plants") })
afterAll(async () => { await house?.close() })

const row = (p: Page, title: string) => p.getByRole("link").filter({ has: p.getByText(title, { exact: true }) })
const chip = (p: Page, name: string) => p.getByRole("radio", { name, exact: true })
const titles = (p: Page) => p.locator("main a b").allTextContents()

test("the list is grouped by place, says when to check each, and finds by part of a name", async () => {
  await elena.getByText("8 in 2 posti").waitFor()
  expect(await elena.locator("h2").allTextContents()).toEqual(["Balcone sud", "Soggiorno", "Senza posto"])
  expect(await titles(elena)).toEqual(["Basilico", "Rosmarino", "Timo cedrino", "Caffè", "Ficus", "Pilea", "Potos", "Aloe"])
  await row(elena, "Basilico").getByText(/^Da controllare /).waitFor()
  await row(elena, "Rosmarino").getByText("Da controllare oggi").waitFor()
  const search = elena.getByLabel("Cerca tra le tue piante")
  await search.fill("cedr")
  expect(await titles(elena)).toEqual(["Timo cedrino"])
  await search.fill("caffe")
  expect(await titles(elena)).toEqual(["Caffè"])
  await search.fill("palma")
  await elena.getByText("Nessuna pianta con questo nome").waitFor()
  await search.fill("")
  expect((await titles(elena)).length).toBe(8)
})

test("without a network a line on the list says so, and goes when it is back", async () => {
  const { page, context } = await house.person("Marta")
  await context.setOffline(true)
  await page.getByText("Senza rete").waitFor()
  await page.getByText("Rispondi pure: parte tutto quando torna").waitFor()
  await context.setOffline(false)
  await page.getByText("Senza rete").waitFor({ state: "hidden" })
})

test("an answer shows at once, on the other phone too, and can be taken back everywhere", async () => {
  await row(elena, "Basilico").click()
  await elena.getByRole("heading", { name: "Basilico" }).waitFor()
  await elena.getByText("Balcone sud, annaffiata 4 giorni fa").waitFor()
  await button(elena, "Annaffiata").click()
  await elena.getByText("Fatto, grazie").waitFor()
  await elena.getByText("Balcone sud, annaffiata oggi").waitFor()
  const checks = elena.locator(".checks .fact")
  await expect.poll(() => checks.allInnerTexts()).toHaveLength(3)
  expect((await checks.allInnerTexts())[0]!.split("\n")).toEqual(["Oggi", "E", "Annaffiata, Elena"])
  await sent(elena)
  await tab(bruno, "Piante").click()
  await look(bruno)
  await row(bruno, "Basilico").locator(".sprout").waitFor()
  await row(bruno, "Basilico").click()
  // someone else's watering says whose it is
  await bruno.locator(".said").getByText("Annaffiata, Elena").waitFor()
  await button(elena, "Annulla").click()
  await elena.getByText("Balcone sud, annaffiata 4 giorni fa").waitFor()
  await button(elena, "Ancora umida").waitFor()
  await sent(elena)
  await look(bruno)
  await bruno.getByText("Balcone sud, annaffiata 4 giorni fa").waitFor()
})

test("a double tap: on 'Undo' it waters nothing, and on a plant of the list it only opens it", async () => {
  const given = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { answer: { undone: number }[] } }).rows.answer.filter((a) => !a.undone).length
  const before = await given()
  await row(elena, "Basilico").click()
  await button(elena, "Annaffiata").click()
  await button(elena, "Annulla").dblclick()
  await button(elena, "Annaffiata").waitFor()
  await elena.waitForTimeout(300); await sent(elena)
  expect(await given()).toBe(before)
  // where the screens do not slide into each other, a button stands at once where the row was
  const { page } = await house.person("Sara", { more: { reducedMotion: "reduce" } })
  await page.goto(`/plant/${ids.Potos}`)
  const b = (await button(page, "Annaffiata").boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2
  await page.goto("/plants"); await row(page, "Potos").waitFor()
  const under = await page.evaluate((y) => {
    const most = document.documentElement.scrollHeight - innerHeight
    for (const r of document.querySelectorAll(".row")) { const { top, height } = r.getBoundingClientRect(), by = top + height / 2 - y; if (by >= 0 && by <= most) { scrollTo(0, by); return r.querySelector("b")!.textContent! } }
    return ""
  }, y)
  await page.mouse.click(x, y)
  await page.getByRole("heading", { name: under }).waitFor()
  await page.mouse.click(x, y)
  await page.waitForTimeout(300); await sent(page)
  expect(await given()).toBe(before)
})

test("still moist: it waits, and on the next visit the question is there again", async () => {
  await row(elena, "Potos").click()
  await button(elena, "Ancora umida").click()
  await elena.getByText("Va bene, aspettiamo").waitFor()
  await elena.getByText("Soggiorno, annaffiata 9 giorni fa").waitFor()
  await button(elena, "Indietro").click()
  await row(elena, "Potos").locator(".nap").waitFor()
  await row(elena, "Potos").click()
  await button(elena, "Annaffiata").waitFor()
})

test("name, type, place and pot change, and only what changed is sent", async () => {
  await row(elena, "Ficus").click()
  await button(elena, "Modifica").click()
  await elena.getByLabel("Nome della pianta").fill("Ficus benjamin")
  await elena.getByRole("button", { name: "Tipo Non so" }).click()
  await elena.getByRole("dialog").getByText("Tropicale da foglia").click()
  // meanwhile Bruno moves it: both changes stay
  await tell(bruno, { table: "plant", id: ids.Ficus, set: { place: sud } })
  await chip(elena, "Grande").click()
  const [r] = await Promise.all([elena.waitForRequest((q) => q.url().endsWith("/api/sync") && q.postData()!.includes("benjamin")), button(elena, "Salva").click()])
  expect((r.postDataJSON() as { changes: object[] }).changes).toEqual([{ table: "plant", id: ids.Ficus, set: { name: "Ficus benjamin", type: "tropical", pot: "large" } }])
  await elena.getByRole("heading", { name: "Ficus benjamin" }).waitFor()
  await elena.getByText("Balcone sud, nessuna annaffiatura segnata").waitFor()
})

test("a photo is added from the plant's page, and changed from its form", async () => {
  await row(elena, "Pilea").click()
  const picture = (colour: string) => elena.evaluate(async (colour) => {
    const c = Object.assign(document.createElement("canvas"), { width: 900, height: 600 }), pen = c.getContext("2d")!
    pen.fillStyle = colour; pen.fillRect(0, 0, 900, 600)
    return Array.from(new Uint8Array(await (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg")))!.arrayBuffer()))
  }, colour).then((b) => ({ name: "p.jpg", mimeType: "image/jpeg", buffer: Buffer.from(b) }))
  /** The colour in the middle of the photo on the page. */
  const middle = () => elena.locator(".photo.large img").evaluate(async (i: HTMLImageElement) => {
    await i.decode(); const c = document.createElement("canvas"), pen = c.getContext("2d")!; pen.drawImage(i, 0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => (v > 128 ? 1 : 0)).join("")
  })
  await button(elena, "Aggiungi una foto").waitFor()
  await elena.locator("input[type=file]").setInputFiles(await picture("#f00"))
  await expect.poll(middle).toBe("100")
  await button(elena, "Modifica").click()
  await button(elena, "Cambia la foto").waitFor()
  await elena.locator("input[type=file]").setInputFiles(await picture("#00f"))
  await expect.poll(middle).toBe("001")
  await Promise.all([elena.waitForResponse((r) => r.request().method() === "PUT" && r.ok()), button(elena, "Salva").click()])
  await expect.poll(middle).toBe("001")
})

test("removing asks first; a young person is not offered it", async () => {
  await row(elena, "Aloe").click()
  await button(elena, "Modifica").click()
  await button(elena, "Togli la pianta").click()
  await elena.getByRole("dialog", { name: "Togliere Aloe?" }).getByText("Va nel cestino. Dopo una settimana sparisce per sempre.").waitFor()
  await button(elena, "Togli").click()
  await elena.getByText("7 in 2 posti").waitFor()
  await sent(elena)
  await tab(bruno, "Piante").click()
  await look(bruno)
  await expect.poll(() => titles(bruno)).not.toContain("Aloe")
  const { page } = await house.person("Paolo", { role: "young" })
  await row(page, "Potos").click()
  await button(page, "Modifica").click()
  await button(page, "Salva").waitFor()
  expect(await button(page, "Togli la pianta").count()).toBe(0)
})

/** Counts the animations the page starts from now on. */
const watch = (p: Page) => p.evaluate(() => {
  const w = window as unknown as { moves: string[] }, real = Element.prototype.animate
  w.moves = []
  Element.prototype.animate = function (...a) { w.moves.push(this.getAttribute("class") ?? this.tagName); return real.apply(this, a) }
})
const moves = (p: Page) => p.evaluate(() => (window as unknown as { moves: string[] }).moves)

test("a drop flies and a sprout grows; with less motion only the sprout is there", async () => {
  await row(elena, "Rosmarino").click()
  await watch(elena)
  await button(elena, "Annaffiata").click()
  await elena.locator(".large .sprout").waitFor()
  await expect.poll(async () => (await moves(elena)).filter((m) => m.includes("drop")).length).toBeGreaterThan(5)
  await expect.poll(async () => (await moves(elena)).some((m) => m.includes("sprout"))).toBe(true)
  // nothing stays behind
  await expect.poll(() => elena.locator("svg.drop").count()).toBe(0)
  await tab(elena, "Casa").click()
  expect((await moves(elena)).length).toBeGreaterThan(8)

  const { page } = await house.person("Bruno", { more: { reducedMotion: "reduce" } })
  await row(page, "Timo cedrino").click()
  await watch(page)
  await button(page, "Annaffiata").click()
  await page.locator(".large .sprout").waitFor()
  await tab(page, "Piante").click()
  expect(await moves(page)).toEqual([])
})

test("a double tap waters once and does not take it back", async () => {
  await row(elena, "Caffè").click()
  const b = (await button(elena, "Annaffiata").boundingBox())!, at = [b.x + b.width - 12, b.y + b.height / 2] as const
  // while the page arrives, taps do not reach it
  await expect.poll(() => elena.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent, at)).toBe("Annaffiata")
  await elena.mouse.dblclick(...at, { delay: 40 })
  await elena.getByText("Fatto, grazie").waitFor()
  await elena.waitForTimeout(600)
  await elena.getByText("Fatto, grazie").waitFor()
  await button(elena, "Annulla").click()
  await button(elena, "Annaffiata").waitFor()
})

test("the server does not answer: the list says so, and a phone that knows nothing yet does not say there are no plants", async () => {
  const down = (p: Page) => p.route("**/api/sync", (r) => r.fulfill({ status: 500, json: { error: "other" } }))
  // before the page opens: a request that leaves while the interception starts is seen by nobody
  await down(elena)
  await elena.goto("/plants")
  await elena.getByText("Il server non risponde").waitFor()
  await elena.getByText("Rispondi pure: l'app riprova da sola").waitFor()
  await elena.unroute("**/api/sync")
  await look(elena)
  await elena.getByText("Il server non risponde").waitFor({ state: "hidden" })
  const { page, context } = await house.person("Ivo")
  await page.evaluate(() => { indexedDB.deleteDatabase("potsy") })
  await down(page)
  await page.goto("/plants")
  await page.getByText("Il server non risponde").waitFor()
  expect(await page.getByText("Ancora nessuna pianta").count()).toBe(0)
  await context.close()
})
