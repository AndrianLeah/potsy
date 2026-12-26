import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type House, look, openHouse, tab, tell } from "./house.ts"

let house: House, elena: Page
const balcony = crypto.randomUUID(), last = crypto.randomUUID()
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await tell(elena, add("place", { name: "Balcone", kind: "balcony", position: 1 }, balcony), ...Array.from({ length: 24 }, (_, i) => add("plant", { name: `Pianta ${i + 1}`, pot: "small", place: balcony })), add("plant", { name: "Zenzero", pot: "small", place: balcony }, last))
  await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

/** Notes down every animation of the page: whose it is and when it ends. */
const watch = (p: Page) => p.evaluate(() => {
  const w = window as unknown as { moves: { of: string; ends: number }[] }, real = Element.prototype.animate
  w.moves = []
  Element.prototype.animate = function (frames, o) { const { duration = 0, delay = 0 } = o as KeyframeAnimationOptions; w.moves.push({ of: this.closest("a")?.getAttribute("href") ?? this.tagName, ends: Number(duration) + delay }); return real.call(this, frames, o) }
})
const moves = (p: Page) => p.evaluate(() => (window as unknown as { moves: { of: string; ends: number }[] }).moves.splice(0))

test("the icon of a tab plays once when it is tapped, for less than 0.7 seconds", async () => {
  await watch(elena)
  for (const [name, href, parts] of [["Casa", "/home", 3], ["Aggiungi", "/add", 1], ["Piante", "/plants", 2], ["Oggi", "/", 2]] as const) {
    await tab(elena, name).click()
    const seen = await moves(elena)
    expect(seen.map((m) => m.of)).toEqual(Array(parts).fill(href))
    expect(Math.max(...seen.map((m) => m.ends))).toBeLessThan(700)
  }
})

test("coming back from a place, its icon plays", async () => {
  await tab(elena, "Casa").click()
  await elena.getByRole("link", { name: "Balcone" }).click()
  await moves(elena)
  await button(elena, "Indietro").click()
  await expect.poll(async () => (await moves(elena)).map((m) => m.of)).toEqual([`/place/${balcony}`])
})

test("going back finds the list where it was, and the photo is free again", async () => {
  await tab(elena, "Piante").click()
  const row = elena.locator(`a[href="/plant/${last}"]`)
  await row.scrollIntoViewIfNeeded()
  const before = await elena.evaluate(() => scrollY)
  expect(before).toBeGreaterThan(500)
  await row.click()
  await elena.getByRole("heading", { name: "Zenzero" }).waitFor()
  expect(await elena.evaluate(() => scrollY)).toBe(0)
  await button(elena, "Indietro").click()
  await row.waitFor()
  await expect.poll(() => elena.evaluate(() => scrollY)).toBe(before)
  await expect.poll(() => row.locator(".photo").evaluate((e: HTMLElement) => e.style.viewTransitionName)).toBe("")
})

test("with less motion nothing plays and everything works", async () => {
  const { page, errors } = await house.person("Bruno", { more: { reducedMotion: "reduce" } })
  await watch(page)
  await tab(page, "Casa").click()
  await page.getByRole("link", { name: "Balcone" }).click()
  await button(page, "Indietro").click()
  await tab(page, "Piante").click()
  await page.locator(`a[href="/plant/${last}"]`).click()
  await page.getByRole("heading", { name: "Zenzero" }).waitFor()
  expect(await moves(page)).toEqual([])
  expect(errors).toEqual([])
})
