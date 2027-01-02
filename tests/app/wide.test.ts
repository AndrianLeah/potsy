// A phone on its side: the bar stands at the left and the page has two halves. Tablets and computers are in computer.test.ts.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, type House, look, openHouse, tell } from "./house.ts"

let house: House, page: Page
const side = { width: 844, height: 390 }, upright = { width: 390, height: 844 }, plant = crypto.randomUUID(), place = crypto.randomUUID()
beforeAll(async () => {
  house = await openHouse()
  page = (await house.person("Elena", { more: { viewport: side } })).page
  await tell(page, add("place", { name: "Balcone", kind: "balcony", position: 1 }, place), add("plant", { name: "Basilico", type: "herb", place, pot: "small" }, plant), ...["Menta", "Salvia", "Timo", "Rosmarino", "Pilea"].map((name) => add("plant", { name, place, pot: "small" })))
}, 60_000)
afterAll(async () => { await house?.close() })

const box = async (selector: string, nth = 0) => (await page.locator(selector).nth(nth).boundingBox())!
/** How many of these are whole on the screen, not behind the bar, without scrolling. */
const whole = (selector: string) => page.evaluate((s) => {
  const bar = document.querySelector("nav")?.getBoundingClientRect().top, floor = bar || innerHeight
  return [...document.querySelectorAll(s)].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= floor }).length
}, selector)

test("the bar goes to the side, and back to the bottom", async () => {
  await page.goto("/"); await page.locator(".act button").first().waitFor()
  expect(await box("nav")).toMatchObject({ x: 0, y: 0, height: 390 })
  expect((await box("nav")).width).toBeLessThan(100)
  expect((await box("main .top")).x).toBeGreaterThan((await box("nav")).width)
  await page.setViewportSize(upright)
  expect(await box("nav")).toMatchObject({ x: 0, width: 390 })
  expect((await box("nav")).y).toBeGreaterThan(700)
  await page.setViewportSize(side)
})

test("Today shows four plants at once, each on one line, beside the count", async () => {
  await page.goto("/"); await page.locator(".act button").first().waitFor()
  expect(await whole(".row:has(.photo)")).toBeGreaterThanOrEqual(4)
  expect((await box(".row:has(.photo)")).height).toBe(80)
  expect(await box(".row .photo")).toMatchObject({ width: 44, height: 56 })
  expect((await box(".row:has(.photo)")).x).toBeGreaterThan((await box(".top")).x + (await box(".top")).width)
})

test("a plant shows its photo, both answers and its soil at once, and the photo stays while the rest scrolls", async () => {
  await page.goto(`/plant/${plant}`); await page.locator(".soil").waitFor()
  expect(await whole(".photo.large")).toBe(1)
  expect(await whole(".answers button")).toBe(2)
  expect(await whole(".soil h2")).toBe(1)
  await page.setViewportSize({ width: 844, height: 340 })
  await page.evaluate(() => scrollTo(0, 60)); await page.waitForTimeout(50)
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0)
  expect((await box(".photo.large")).y).toBeGreaterThanOrEqual(24)
  expect((await box("h1")).x).toBeGreaterThan((await box(".photo.large")).x + (await box(".photo.large")).width)
  await page.setViewportSize(side)
})

test("where there is no room for two halves, a plant and its answers are still seen at once", async () => {
  await page.setViewportSize({ width: 667, height: 375 })
  await page.goto(`/plant/${plant}`); await page.locator(".soil").waitFor()
  await page.evaluate(() => scrollTo(0, 0))
  const seen = [await whole(".photo.large"), await whole(".answers button")]
  await page.setViewportSize(side)
  expect(seen).toEqual([1, 2])
})

test("plants and places stand side by side", async () => {
  await page.goto("/plants"); await page.locator(".row").first().waitFor()
  const [one, two, three] = [await box(".row"), await box(".row", 1), await box(".row", 2)]
  expect(two.y).toBe(one.y)
  expect(two.x).toBeGreaterThan(one.x + one.width)
  expect(three).toMatchObject({ x: one.x, y: one.y + one.height })
})

test("a form has its photo beside what is asked, and adding has both ways in sight", async () => {
  await page.goto(`/plant/${plant}/edit`); await page.locator("form").waitFor()
  for (const what of ["label", "section"]) expect((await box(what)).x).toBeGreaterThan((await box(".photo.large")).x + (await box(".photo.large")).width)
  expect(await whole("label")).toBe(1)
  expect(await whole("form .photo.large, form .photo-link")).toBe(2)
  // the photo stays in sight, with the word that changes it
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(50)
  expect(await whole("form .photo.large, form .photo-link")).toBe(2)
  await page.evaluate(() => scrollTo(0, 0))
  await page.goto("/add"); await page.locator("input[type=search]").waitFor()
  expect((await box("input[type=search]")).y).toBeLessThan(200)
})

test("a holiday has its days beside the title, and what to sow stands two by two", async () => {
  const garden = crypto.randomUUID()
  await page.context().clock.setSystemTime(Date.parse("2026-04-05T10:00:00Z"))
  await tell(page, add("place", { name: "Orto", kind: "garden", position: 2 }, garden), { table: "home", id: "home", set: { away_from: "2026-04-10", away_to: "2026-05-10" } })
  await look(page)
  await page.goto(`/place/${garden}/sow`); await page.locator("section > button").first().waitFor()
  expect((await box("section > button", 1)).y).toBe((await box("section > button")).y)
  await page.goto("/away"); await page.locator("section").first().waitFor()
  for (const what of [".fact", "section"]) expect((await box(what)).x).toBeGreaterThan((await box("h1")).x + (await box("h1")).width)
  expect((await box(".fact")).y).toBeLessThan(60)
})
