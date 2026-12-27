import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type House, look, openHouse, tab, tell } from "./house.ts"

let house: House, elena: Page
const balcony = crypto.randomUUID()
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await tell(elena, add("place", { name: "Balcone sud", kind: "balcony", position: 1 }, balcony), add("place", { name: "Soggiorno", kind: "room", position: 2 }))
  await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

const row = (p: Page, title: string) => p.getByRole("link").filter({ has: p.getByText(title, { exact: true }) })
const chip = (p: Page, name: string) => p.getByRole("radio", { name, exact: true })
const names = (p: Page) => p.getByLabel("Nome della pianta"), search = (p: Page) => p.getByRole("searchbox", { name: "Cerca il nome" })
/** A photo as a phone takes it: large, lying on its side, with a note that says how to turn it. */
async function photo(p: Page, seed: number): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const text = await p.evaluate(async (seed) => {
    const c = Object.assign(document.createElement("canvas"), { width: 4000, height: 3000 }), pen = c.getContext("2d")!
    for (let i = 0; i < 9000; i++) { pen.fillStyle = `hsl(${(i * 47 * seed) % 360} 60% ${20 + (i % 60)}%)`; pen.fillRect((i * 389 * seed) % 4000, (i * 211) % 3000, 90, 70) }
    const jpeg = new Uint8Array(await (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9)))!.arrayBuffer())
    const turn = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]
    return new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(",")[1]!); r.readAsDataURL(new Blob([jpeg.slice(0, 2), new Uint8Array(turn), jpeg.slice(2)])) })
  }, seed)
  return { name: `plant-${seed}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(text, "base64") }
}
async function choose(p: Page, files: Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0]): Promise<void> {
  await p.locator("input[type=file][multiple]").setInputFiles(files)
  await p.getByRole("heading", { name: "Che piante sono" }).waitFor()
}
/** The size of the photo in this row, once it is drawn. */
const drawn = (p: Page, title: string) => row(p, title).locator("img").evaluate(async (i: HTMLImageElement) => { await i.decode(); return [i.naturalWidth, i.naturalHeight] as const })

test("a plant by name: place, pot, last water, and it is in the list", async () => {
  await tab(elena, "Aggiungi").click()
  await search(elena).fill("Basilico")
  await search(elena).press("Enter")
  await elena.getByRole("heading", { name: "Dove stanno" }).waitFor()
  await chip(elena, "Balcone sud").click()
  await chip(elena, "Piccolo").click()
  await chip(elena, "Ieri").click()
  await button(elena, "Aggiungi la pianta").click()
  await row(elena, "Basilico").getByText(/^Da controllare /).waitFor()
  const { page, errors } = await house.person("Bruno", { kind: "iphone" })
  await tab(page, "Piante").click()
  await row(page, "Basilico").getByText(/^Da controllare /).waitFor()
  expect(errors).toEqual([])
})

test("photos chosen together become plants with their names, upright, and another phone sees them", async () => {
  const { page: bruno } = await house.person("Bruno"), sent: string[] = []
  elena.on("request", (r) => { if (r.method() === "PUT" && r.url().includes("/api/photo/")) sent.push(new URL(r.url()).pathname) })
  await tab(elena, "Aggiungi").click()
  await choose(elena, [await photo(elena, 1), await photo(elena, 3)])
  await expect.poll(() => button(elena, "Non la riconosco. Cerca il nome").count()).toBe(2)
  await names(elena).nth(0).fill("Menta")
  // leaving the field writes a shorter name under the finger: the tap still counts
  const { x, y, width, height } = (await button(elena, "Non la riconosco. Cerca il nome").first().boundingBox())!
  await elena.mouse.click(x + width - 6, y + height / 2)
  await elena.getByRole("dialog", { name: "Che pianta è?" }).getByRole("button", { name: "Chiudi" }).click()
  // no photo told that name: the line at the top stays as it was, and moves nothing below it
  await elena.getByText("Scrivi i nomi. Quello che non sai, lascialo vuoto.").waitFor()
  // the name of a common plant says what it is; of the other at least the type is known
  await button(elena, "Non la riconosco. Cerca il nome").last().click()
  await button(elena, "Mentha spicata").waitFor()
  await elena.getByRole("dialog", { name: "Che pianta è?" }).getByText("Aromatica tenera").click()
  await button(elena, "Aromatica tenera").waitFor()
  await button(elena, "Avanti").click()
  // what was chosen last time is still chosen
  expect(await chip(elena, "Balcone sud").getAttribute("aria-checked")).toBe("true")
  expect(await chip(elena, "Piccolo").getAttribute("aria-checked")).toBe("true")
  await chip(elena, "Soggiorno").click()
  await button(elena, "Aggiungi 2 piante").click()
  for (const name of ["Menta", "Pianta 1"]) {
    const [w, h] = await drawn(elena, name)
    expect(h, name).toBeGreaterThan(w)
    expect(h).toBeLessThanOrEqual(240)
  }
  await expect.poll(() => sent.length).toBe(2)
  for (const path of sent) {
    const full = await bruno.request.get(path), small = await bruno.request.get(`${path}?small`)
    expect([full.status(), small.status()]).toEqual([200, 200])
    expect((await full.body()).length).toBeLessThanOrEqual(200_000)
    expect((await small.body()).length).toBeLessThanOrEqual(20_000)
  }
  await look(bruno)
  const [w, h] = await drawn(bruno, "Menta")
  expect(h).toBeGreaterThan(w)
  // sent once
  await look(elena)
  expect(sent.length).toBe(2)
})

test("a photo that cannot be opened says so, and the others go on", async () => {
  const broken = { name: "notes.heic", mimeType: "image/heic", buffer: Buffer.from("not a photo") }
  await tab(elena, "Aggiungi").click()
  await elena.locator("input[type=file][multiple]").setInputFiles([broken])
  await elena.getByText("Questa foto non si apre. Provane un'altra.").waitFor()
  await elena.getByRole("heading", { name: "Aggiungi" }).waitFor()
  await choose(elena, [broken, await photo(elena, 5)])
  await names(elena).waitFor()
  await elena.getByText("Questa foto non si apre. Provane un'altra.").waitFor()
  await elena.getByRole("button", { name: "Togli Pianta 2" }).click()
  await elena.getByRole("heading", { name: "Aggiungi" }).waitFor()
})

test("the app is closed between the photo and the name: both are still there", async () => {
  const { page, context } = await house.person("Marta")
  await tab(page, "Aggiungi").click()
  await choose(page, [await photo(page, 7)])
  await names(page).fill("Sal")
  await page.close()
  const again = await context.newPage()
  await again.goto("/add")
  await button(again, "1 pianta da finire").click()
  expect(await names(again).inputValue()).toBe("Sal")
  await again.locator("img").waitFor()
  await names(again).fill("Salvia")
  // the camera again, without losing the first
  await again.locator("input[type=file][capture]").setInputFiles(await photo(again, 9))
  await expect.poll(() => names(again).count()).toBe(2)
  expect(await names(again).nth(0).inputValue()).toBe("Salvia")
})

test("a new place on the way comes back here, chosen", async () => {
  await elena.goto("/add")
  await search(elena).fill("Timo")
  await search(elena).press("Enter")
  await button(elena, "Nuovo posto").click()
  await chip(elena, "Giardino").click()
  await elena.getByLabel("Nome", { exact: true }).fill("Orto")
  await button(elena, "Aggiungi").click()
  await chip(elena, "Orto").waitFor()
  expect(await chip(elena, "Orto").getAttribute("aria-checked")).toBe("true")
  await button(elena, "Aggiungi la pianta").click()
  await row(elena, "Timo").getByText("Da controllare oggi").waitFor()
})

test("all of it without a network, also closing the app, and the others see it when the network returns", async () => {
  const { page, context, errors } = await house.person("Ugo")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await tab(page, "Aggiungi").click()
  await choose(page, [await photo(page, 11)])
  await names(page).fill("Ficus")
  await button(page, "Avanti").click()
  await chip(page, "Oggi").click()
  await button(page, "Aggiungi la pianta").click()
  await row(page, "Ficus").getByText(/^Da controllare/).waitFor()
  await page.close()
  const again = await context.newPage()
  await again.goto("/")
  expect((await drawn(again, "Ficus"))[1]).toBeGreaterThan(100)
  await Promise.all([again.waitForResponse((r) => r.request().method() === "PUT" && r.ok()), context.setOffline(false)])
  await elena.goto("/")
  expect((await drawn(elena, "Ficus"))[1]).toBeGreaterThan(100)
  expect(errors).toEqual([])
})

test("Next pressed while the photos are still being made waits for all of them", async () => {
  await elena.goto("/add")
  const many = await Promise.all([13, 15, 17].map((n) => photo(elena, n)))
  await choose(elena, many)
  await button(elena, "Avanti").click()
  await elena.getByRole("heading", { name: "Dove stanno" }).waitFor()
  await chip(elena, "Senza posto").click()
  await button(elena, "Aggiungi 3 piante").click()
  await elena.getByText("Senza posto").waitFor()
})

test("a photo that is not used does not stay on the phone", async () => {
  const stored = () => elena.evaluate(async () => (await (await caches.open("photos")).keys()).length), before = await stored()
  await elena.goto("/add")
  await choose(elena, [await photo(elena, 19)])
  await names(elena).waitFor()
  expect(await stored()).toBe(before + 2)
  await elena.getByRole("button", { name: /^Togli/ }).click()
  await expect.poll(stored).toBe(before)
})

test("signing out with plants still to finish says so first", async () => {
  const { page } = await house.person("Sara")
  await page.goto("/add")
  await choose(page, [await photo(page, 21)])
  await names(page).fill("Edera")
  await page.goto("/settings")
  await button(page, "Esci").click()
  await page.getByRole("alert").getByText("Se esci si perde: 1 pianta da finire. Tocca ancora per uscire.").waitFor()
  expect(new URL(page.url()).pathname).toBe("/settings")
  await button(page, "Esci").click()
  await page.waitForURL("**/enter")
})
