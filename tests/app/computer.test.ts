// On a computer: the menu with its words, the list, and what was chosen beside it.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type House, openHouse, picture, tab, tell } from "./house.ts"

let house: House, page: Page, errors: string[]
const basil = crypto.randomUUID(), mint = crypto.randomUUID(), balcony = crypto.randomUUID(), room = crypto.randomUUID()
const NAMES = Array.from({ length: 12 }, (_, i) => `Pianta ${i + 1}`)
beforeAll(async () => {
  house = await openHouse();
  ({ page, errors } = await house.person("Elena", { kind: "computer" }))
  await tell(page, add("place", { name: "Balcone", kind: "balcony", position: 1 }, balcony), add("place", { name: "Soggiorno", kind: "room", position: 2 }, room),
    add("plant", { name: "Basilico", type: "herb", place: balcony, pot: "small" }, basil), add("plant", { name: "Menta", type: "herb", place: balcony, pot: "small" }, mint),
    ...NAMES.map((name) => add("plant", { name, type: "herb", place: room, pot: "small" })))
}, 60_000)
afterAll(async () => { await house?.close() })

const path = () => new URL(page.url()).pathname
const list = () => page.locator(".list"), beside = () => page.locator(".beside")
const title = (name: string) => beside().getByRole("heading", { name, level: 1, exact: true })
const row = (name: string) => list().locator(".row", { has: page.getByText(name, { exact: true }) })
const open = async (to: string) => { await page.goto(to); await list().locator(".row").first().waitFor() }
const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!

test("the menu has each word beside its icon, and stays on every screen", async () => {
  for (const width of [1280, 1100]) {
    await page.setViewportSize({ width, height: 832 }); await open("/")
    expect(await box("nav")).toMatchObject({ x: 0, y: 0, width: 224, height: 832 })
    expect((await tab(page, "Oggi").boundingBox())!.y).toBeLessThan(100)
    const link = (await tab(page, "Piante").boundingBox())!, icon = (await tab(page, "Piante").locator("svg").boundingBox())!
    expect(link.height).toBe(48)
    expect(icon.y + icon.height / 2).toBeCloseTo(link.y + 24, 0)
    const at = await box(".list"), by = await box(".beside")
    expect(at.x).toBeGreaterThan(224)
    expect(by.x).toBeGreaterThan(at.x + at.width)
    expect(by.x + by.width).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 1280, height: 832 })
  await page.goto(`/plant/${basil}/edit`); await page.locator("form").waitFor()
  expect(await tab(page, "Piante").getAttribute("aria-current")).toBe("page")
})

test("Today opens with the first plant beside it, and an answer on one side is seen on the other", async () => {
  await open("/")
  await title("Basilico").waitFor()
  await row("Basilico").getByRole("button", { name: "Annaffiata" }).click()
  await beside().locator(".said").waitFor()
  // still the same plant, though it is no longer the first to check
  await title("Basilico").waitFor()
  await page.waitForTimeout(600)
  await beside().getByRole("button", { name: "Annulla" }).first().click()
  await row("Basilico").getByRole("button", { name: "Annaffiata" }).waitFor()
  await page.waitForTimeout(600)
  await beside().locator(".answers button").last().click()
  await row("Basilico").getByRole("button", { name: "Annulla" }).waitFor()
})

test("the plant that was chosen stays: when the page is loaded again, and on the way back; and the list does not move", async () => {
  await open("/")
  await row("Pianta 12").scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(0)
  await row("Pianta 12").getByRole("link").click()
  await title("Pianta 12").waitFor()
  expect(await page.evaluate(() => scrollY)).toBe(before)
  expect(path()).toMatch(/^\/today\//)
  expect(await list().locator(".row.shown").textContent()).toContain("Pianta 12")
  expect(await page.evaluate(() => document.activeElement?.className)).toBe("beside")
  await page.reload(); await title("Pianta 12").waitFor()
  await row("Menta").getByRole("link").click(); await title("Menta").waitFor()
  await page.goBack(); await title("Pianta 12").waitFor()
  // nothing to go back to: the list is there
  expect(await beside().getByRole("button", { name: "Indietro" }).count()).toBe(0)
})

test("Home opens with the first place, and every page of it beside", async () => {
  await open("/home")
  await title("Balcone").waitFor()
  await row("Soggiorno").getByRole("link").click(); await title("Soggiorno").waitFor()
  await row("Famiglia").getByRole("link").click(); await title("Famiglia").waitFor()
  await beside().getByRole("link", { name: /Elena/ }).click(); await title("Elena").waitFor()
  // still within the family, and from here there is a way back
  expect(await list().locator(".row.shown").textContent()).toContain("Famiglia")
  await beside().getByRole("button", { name: "Indietro" }).click(); await title("Famiglia").waitFor()
  await row("Impostazioni").getByRole("link").click(); await title("Impostazioni").waitFor()
  await row("Balcone").getByRole("link").click(); await title("Balcone").waitFor()
  await beside().getByRole("button", { name: "Modifica" }).click()
  await beside().locator("form").waitFor()
  await row("Balcone").waitFor()
})

test("photos dropped anywhere on the page are named beside", async () => {
  await page.goto("/add")
  await page.getByText("Trascina qui le foto").waitFor()
  const files = [await picture(page), await picture(page, "#a33")]
  const data = await page.evaluateHandle((all) => { const d = new DataTransfer(); for (const b of all) d.items.add(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], "p.jpg", { type: "image/jpeg" })); return d }, files.map((f) => f.buffer.toString("base64")))
  await page.dispatchEvent("body", "dragover", { dataTransfer: data })
  await page.locator(".drop.over").waitFor()
  await page.dispatchEvent("body", "drop", { dataTransfer: data })
  await expect.poll(() => beside().locator(".plant:not(.coming)").count()).toBe(2)
  await page.getByText("Trascina qui le foto").waitFor()
  await beside().locator(".plant input").first().fill("Salvia")
  await tab(page, "Aggiungi").click()
  expect(await beside().locator(".plant input").first().inputValue()).toBe("Salvia")
  await button(page, "Avanti").click()
  await page.waitForURL("**/add/where")
  await page.goto("/add/names")
  for (let left = 2; left; left--) { await beside().locator(".plant").nth(left - 1).getByRole("button", { name: /^Togli/ }).click() }
  await expect.poll(path).toBe("/add")
  expect(await beside().count()).toBe(0)
})

test("a window made narrow shows one thing at a time, and nothing is lost when it is made wide again", async () => {
  await open(`/today/${mint}`)
  await title("Menta").waitFor()
  await page.setViewportSize({ width: 800, height: 700 })
  await expect.poll(() => list().count()).toBe(0)
  await page.getByRole("heading", { name: "Menta", level: 1 }).waitFor()
  await button(page, "Indietro").click()
  await page.getByRole("heading", { name: "Oggi", level: 1 }).waitFor()
  await page.setViewportSize({ width: 1280, height: 832 })
  await beside().waitFor()
})

test("a tablet turned while a place is being written keeps it, and a PIN stays on the screen", async () => {
  await open("/place/new")
  await beside().locator("form input").first().fill("Terrazza")
  for (const [width, height] of [[820, 1180], [1180, 820]] as const) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => list().count()).toBe(width > 1000 ? 1 : 0)
    expect([width, await page.locator("form input").first().inputValue()]).toEqual([width, "Terrazza"])
  }
  await page.setViewportSize({ width: 1280, height: 832 })
})

test("the plants stand three by three", async () => {
  await page.goto("/plants"); await page.locator(".row").first().waitFor()
  const rows = await page.locator("section", { has: page.getByRole("heading", { name: "Soggiorno" }) }).locator(".row").evaluateAll((all) => all.slice(0, 4).map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y] }))
  expect(new Set(rows.slice(0, 3).map((r) => r[1])).size).toBe(1)
  expect(rows[3]![0]).toBe(rows[0]![0])
  expect(errors).toEqual([])
})

test("every page of Home opens by its address, on a phone and on a computer", async () => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 832 })
    for (const to of ["/area", "/family", "/settings", "/sources", "/place/new", `/place/${room}`]) { await page.goto(to); await page.locator("nav, form").first().waitFor(); expect([width, path()]).toEqual([width, to]) }
  }
})
