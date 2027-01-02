// What is drawn over Today for a warning: the full-screen ones with their Ok, and those that pass.
import type { BrowserContext, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { clock, isoDay } from "../../shared/day.ts"
import { add, cut, type Device, type House, look, MILANO, openHouse, tell, tellIn, town } from "./house.ts"

const H = 3_600_000, DAY = 24 * H, rome = clock("Europe/Rome"), midnight = rome.start(rome.day(Date.now())), at = (h: number) => midnight + h * H
const balcony = crypto.randomUUID(), basil = crypto.randomUUID()
const between = (a: number, b: number, is: object) => (t: number) => (t >= at(a) && t < at(b) ? is : {})
const SIZES = { "a phone": [390, 844], "a phone on its side": [844, 390], "a tablet": [820, 1180], "a tablet on its side": [1180, 820], "a computer": [1440, 900], "a computer upright": [1080, 1920] } as const
let house: House
beforeAll(async () => {
  house = await openHouse(); const { page } = await house.person("Elena"), had = (plant: string) => add("answer", { plant, kind: "watered", at: at(9) - DAY }), tree = crypto.randomUUID()
  await tell(page, add("place", { name: "Balcone", kind: "balcony", rain: 1, position: 1 }, balcony), add("plant", { name: "Basilico", pot: "medium", place: balcony, type: "herb" }, basil), had(basil), add("plant", { name: "Olivo", pot: "large", place: balcony, type: "tree" }, tree), had(tree))
}, 60_000)
afterAll(async () => { await house?.close() })

const storm = (p: Page) => p.locator("dialog.storm"), peek = (p: Page) => p.locator(".peek"), ok = (p: Page) => storm(p).getByRole("button", { name: "Ok", exact: true })
/** A phone of its own, on which nothing has been shown yet and nobody presses Ok by itself. */
async function phone(more: Parameters<House["device"]>[1] = {}): Promise<Device> {
  delete house.hours; house.sky[0] = {}; house.sky[1] = {}
  const made = await house.person("Elena", { more }); await made.page.removeLocatorHandler(storm(made.page)); return made
}
/** The app opened at that hour, with this weather. */
async function open(p: Page, h: number, hours: House["hours"]): Promise<void> {
  house.hours = hours!; await town(p); await p.clock.setSystemTime(at(h)); await p.goto("/"); await look(p); await p.locator(".row").first().waitFor()
}
/** Out of sight, or in front again. */
const hide = (p: Page, is: boolean) => p.evaluate((is) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => is }); document.dispatchEvent(new Event("visibilitychange")) }, is)
/** Long enough for one to have begun. At another opening it may be the turn of one that is less grave: then `of` says which must not come back. */
const nothing = async (p: Page, of = "dialog.storm, .peek") => { await p.waitForTimeout(1500); expect(await p.locator(of).count()).toBe(0) }
const cold = between(15, 16, { t: -1 }), snowed = between(1, 6, { snow: 2 })

test("the full-screen one is a dialog with a name, and Ok has the focus", async () => {
  const { page, context, errors } = await phone()
  await open(page, 8, cold)
  const is = page.getByRole("dialog", { name: /^Oggi -1\s?°C$/, description: /^Porta dentro o copri.*Basilico/ })
  await is.waitFor()
  expect(await ok(page).evaluate((e) => e === document.activeElement)).toBe(true)
  expect(await is.locator("canvas").getAttribute("aria-hidden")).toBe("true"); expect(await is.locator("svg.pot").getAttribute("aria-hidden")).toBe("true")
  expect(errors).toEqual([]); await context.close()
})

test("ok holds for today; the next day it is said again", async () => {
  const { page, context } = await phone()
  await open(page, 8, cold); await ok(page).click(); await storm(page).waitFor({ state: "detached" })
  await page.locator("[data-warning=cold]").waitFor()
  await open(page, 9, cold); await nothing(page, "dialog.storm")
  await open(page, 32, between(39, 40, { t: -1 })); await storm(page).waitFor()
  await context.close()
})

test("closed with Escape it comes back at the next opening, and not before", async () => {
  const { page, context } = await phone()
  await open(page, 8, cold); await storm(page).waitFor(); await page.keyboard.press("Escape"); await storm(page).waitFor({ state: "detached" }); await nothing(page)
  await open(page, 8, cold); await storm(page).waitFor()
  await context.close()
})

test("one for each opening, the gravest first", async () => {
  const { page, context } = await phone(), both = (t: number) => ({ ...cold(t), ...between(14, 15, { code: 96 })(t) })
  await open(page, 8, both); await page.getByRole("dialog", { name: /°C/ }).waitFor(); await ok(page).click(); await storm(page).waitFor({ state: "detached" }); await nothing(page)
  await open(page, 8, both); await page.getByRole("dialog", { name: /grandina/ }).waitFor()
  await context.close()
})

test("after half an hour out of sight the app is opened again", async () => {
  const { page, context } = await phone(), both = (t: number) => ({ ...cold(t), ...between(14, 15, { code: 96 })(t) })
  await open(page, 8, both); await ok(page).click(); await storm(page).waitFor({ state: "detached" })
  await hide(page, true); await page.clock.setSystemTime(at(8.2)); await hide(page, false); await nothing(page)
  await hide(page, true); await page.clock.setSystemTime(at(8.8)); await hide(page, false); await page.getByRole("dialog", { name: /grandina/ }).waitFor()
  await context.close()
})

test("back after half an hour, what someone else has just done is not shown; without a network it is", async () => {
  const { page, context } = await phone(), { page: other, context: theirs } = await phone(), both = (t: number) => ({ ...cold(t), ...between(10, 11, { code: 96 })(t) })
  const rows = ((await (await other.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { plant: { id: string }[] } }).rows.plant, seen = rows.map(({ id }) => add("answer", { plant: id, kind: "seen", note: "hail", at: at(8.5) }))
  for (const p of [page, other]) { await open(p, 8, both); await ok(p).click(); await storm(p).waitFor({ state: "detached" }); await hide(p, true) }
  await tell(page, ...seen)
  // the server takes its time, the phone is quicker
  await context.route("**/api/sync", async (r) => { await new Promise((done) => setTimeout(done, 1500)); await r.continue() })
  await page.clock.setSystemTime(at(8.8)); await hide(page, false); await page.locator("[data-warning=hail]").waitFor({ state: "detached" }); await nothing(page, "dialog.storm")
  await cut(theirs); await other.clock.setSystemTime(at(8.8)); await hide(other, false); await other.getByRole("dialog", { name: /grandina/ }).waitFor()
  await tell(page, ...seen.map(({ id }) => ({ table: "answer", id, set: { undone: 1 } })))
  await context.close(); await theirs.close()
})

test("ok after midnight on one that was there before holds until the morning, and not for the next night", async () => {
  const { page, context } = await phone(), night = between(26, 30, { t: -1 }), both = (t: number) => ({ ...night(t), ...between(50, 54, { t: -6 })(t) })
  await open(page, 23.95, night); await storm(page).waitFor()
  await page.clock.setSystemTime(at(24.1)); await ok(page).click(); await storm(page).waitFor({ state: "detached" })
  for (const h of [24.2, 29.5]) { await open(page, h, both); await page.locator("[data-warning=cold]").waitFor(); await nothing(page, "dialog.storm") }
  await open(page, 43, both); await page.getByRole("dialog", { name: /-6/ }).waitFor()
  await context.close()
})

test("ok the evening after on one that was still there is not for that of today", async () => {
  const { page, context } = await phone(), both = (t: number) => ({ ...between(26, 30, { t: -1 })(t), ...between(50, 54, { t: -6 })(t) })
  await open(page, 19, both); await page.getByRole("dialog", { name: /-1/ }).waitFor()
  await page.clock.setSystemTime(at(43)); await ok(page).click(); await storm(page).waitFor({ state: "detached" })
  await open(page, 43.1, both); await page.getByRole("dialog", { name: /-6/ }).waitFor()
  await context.close()
})

test("an answer that was on its way before the app went out of sight says nothing of what was done meanwhile", async () => {
  const { page, context } = await phone(), both = (t: number) => ({ ...cold(t), ...between(10, 11, { code: 96 })(t) }); let wait = 0, asked = 0
  await open(page, 8, both); await ok(page).click(); await storm(page).waitFor({ state: "detached" })
  await context.route("**/api/sync", async (r) => { const mine = ++asked; await new Promise((done) => setTimeout(done, wait)); if (mine === 1) await r.abort("internetdisconnected"); else { await new Promise((done) => setTimeout(done, 2500)); await r.continue().catch(() => {}) } })
  wait = 1500; await page.evaluate(() => { dispatchEvent(new Event("online")) }); await expect.poll(() => asked).toBe(1)
  await hide(page, true); await page.clock.setSystemTime(at(8.8)); await hide(page, false)
  // the old one fails now, and the new one is still on its way
  await expect.poll(() => asked).toBe(2); await page.waitForTimeout(1200); expect(await storm(page).count()).toBe(0)
  await page.getByRole("dialog", { name: /grandina/ }).waitFor({ timeout: 8000 })
  await context.close()
})

test("ok in one window is ok in the other", async () => {
  const { page, context } = await phone(), other = await context.newPage()
  await open(page, 8, cold); await storm(page).waitFor()
  await other.clock.setSystemTime(at(8)); await other.goto("/"); await storm(other).waitFor()
  await ok(other).click(); await storm(other).waitFor({ state: "detached" }); await storm(page).waitFor({ state: "detached" })
  await page.locator("[data-warning=cold]").waitFor(); await nothing(page)
  await context.close()
})

test("whoever came with the keys sees where the focus is, and a finger sees no ring", async () => {
  const { page, context } = await phone(), ring = () => ok(page).evaluate((e) => getComputedStyle(e).outlineStyle)
  for (const [how, is] of [["keys", "solid"], ["finger", "none"]] as const) {
    await page.evaluate(() => localStorage.removeItem("shown")); house.hours = cold; await town(page); await page.clock.setSystemTime(at(8)); await page.goto("/plants"); await look(page)
    const tab = page.locator("nav a").first(); if (how === "keys") { await page.keyboard.press("Tab"); await tab.focus(); await page.keyboard.press("Enter") } else await tab.click()
    await storm(page).waitFor(); expect(await ring(), how).toBe(is)
    await page.keyboard.press("Shift"); expect(await ring(), how).toBe("solid")
  }
  await context.close()
})

test("one that passes plays once, and again for the next snow", async () => {
  const { page, context, errors } = await phone()
  await open(page, 9, snowed); await peek(page).waitFor(); await peek(page).waitFor({ state: "detached" })
  await open(page, 9, snowed); await nothing(page, ".peek.snow")
  await open(page, 33, between(25, 30, { snow: 2 })); await page.locator(".peek.snow").waitFor()
  expect(errors).toEqual([]); await context.close()
})

test("two windows: one plays it", async () => {
  const { page, context } = await phone()
  await open(page, 9, () => ({})); house.hours = snowed; await town(page)
  const other = await context.newPage(); await other.clock.setSystemTime(at(9)); await other.goto("/"); await look(other); await other.locator(".peek.snow").waitFor()
  await look(page); await page.locator("[data-warning=snow]").waitFor(); await nothing(page, ".peek.snow")
  await context.close()
})

test("another family has its own", async () => {
  const { page, context } = await phone(), made = ((await (await page.request.post("/api/family", { data: { name: "Nonni" } })).json()) as { id: string }).id, place = crypto.randomUUID(), plant = crypto.randomUUID()
  await tellIn(page, made, add("place", { name: "Terrazza", kind: "balcony", rain: 1, position: 1 }, place), add("plant", { name: "Limone", pot: "large", place, type: "tree" }, plant), add("answer", { plant, kind: "watered", at: at(9) - DAY }))
  await open(page, 9, snowed); await peek(page).waitFor(); await peek(page).waitFor({ state: "detached" })
  expect((await page.request.put("/api/town", { data: MILANO, headers: { "x-home": made } })).ok()).toBe(true)
  await page.goto(`/?family=${made}`); await page.locator("[data-warning=snow]").waitFor(); await peek(page).waitFor()
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("shown")).length)).toBe(2)
  await context.close()
})

test("a tap on a plant works while it snows", async () => {
  const { page, context, errors } = await phone()
  await open(page, 9, snowed); await peek(page).waitFor()
  await page.getByRole("link", { name: /Olivo/ }).or(page.locator("nav a").nth(1)).first().click()
  await peek(page).waitFor({ state: "detached" }); expect(new URL(page.url()).pathname).not.toBe("/")
  expect(errors).toEqual([]); await context.close()
})

test("with animations off the frost is still, and there is no snow", async () => {
  const { page, context } = await phone({ reducedMotion: "reduce" })
  await open(page, 9, snowed); await nothing(page)
  await open(page, 9, cold); await storm(page).waitFor(); await page.waitForTimeout(500)
  const one = await page.screenshot(); await page.waitForTimeout(400)
  expect((await page.screenshot()).equals(one)).toBe(true)
  await ok(page).click(); await storm(page).waitFor({ state: "detached" })
  await context.close()
})

test("if its part cannot be loaded there is just the row", async () => {
  const { page, context, errors } = await phone({ serviceWorkers: "block" })
  await context.route(/assets\/(Storm|Peek)-/, (r) => r.abort("internetdisconnected"))
  await open(page, 8, cold); await page.locator("[data-warning=cold]").waitFor()
  let loads = 0; page.on("load", () => { loads++ }); await nothing(page)
  expect([errors, loads]).toEqual([[], 0]); await context.close()
})

const CASES: Record<string, { hours?: House["hours"]; sky?: House["sky"][number]; away?: true }> = {
  cold: { hours: (t) => (t >= at(8) ? { t: -4 } : {}) }, chill: { hours: (t) => (t >= at(8) ? { t: 6 } : {}) }, hail: { hours: (t) => (t >= at(8) ? { code: 96 } : {}) }, wind: { hours: (t) => (t >= at(8) ? { gust: 70 } : {}) }, heat: { sky: { tmax: 36 } }, leave: { away: true },
}
const lum = (c: number[]) => c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }).reduce((n, v, k) => n + v * [0.2126, 0.7152, 0.0722][k]!, 0)
/** How well white words read on what is behind them, where it is lightest. */
async function contrast(p: Page, context: BrowserContext): Promise<number> {
  const at = await p.evaluate(() => { const r = [...document.querySelectorAll(".storm .words > *, .storm .who b")].map((e) => e.getBoundingClientRect()); document.querySelector<HTMLElement>(".storm .say")!.style.opacity = "0"; return r.map(({ x, y, width, height }) => ({ x, y, width, height })) })
  let worst = 99; const tool = await context.newPage()
  for (const clip of at) {
    const png = (await p.screenshot({ clip })).toString("base64")
    const px = await tool.evaluate(async (png) => { const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode(); const c = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height }), g = c.getContext("2d")!; g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, all: number[][] = []; for (let k = 0; k < d.length; k += 16) all.push([d[k]!, d[k + 1]!, d[k + 2]!]); return all }, png)
    const l = px.map(lum).sort((a, b) => a - b); worst = Math.min(worst, 1.05 / (l[Math.floor(l.length * 0.98)]! + 0.05))
  }
  await tool.close(); return worst
}
test("the six that fill the screen: every format, day and night, all in sight and easy to read", async () => {
  const { page, context, errors } = await phone({ reducedMotion: "reduce" }), wrong: string[] = []
  for (const [kind, is] of Object.entries(CASES)) for (const h of [9, 20]) {
    house.sky[0] = is.sky ?? {}; house.sky[1] = is.sky ?? {}
    for (const [name, [width, height]] of Object.entries(SIZES)) {
      const where = `${kind} at ${h}, ${name}`; await page.setViewportSize({ width, height })
      if (is.away) await tell(page, { table: "home", id: "home", set: { away_from: isoDay(rome.day(at(h)) + 1), away_to: isoDay(rome.day(at(h)) + 9) } })
      await open(page, h, is.hours ?? (() => ({}))); await storm(page).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(150)
      expect(await storm(page).getAttribute("class")).toContain(kind)
      const out = await page.evaluate(() => [...document.querySelectorAll(".storm .pot, .storm h2, .storm p, .storm figure, .storm button")].filter((e) => { const r = e.getBoundingClientRect(); return r.top < 8 || r.bottom > innerHeight - 8 || r.left < 8 || r.right > innerWidth - 8 }).length + (document.documentElement.scrollWidth > innerWidth ? 100 : 0))
      const pair = await ok(page).evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor].map((c) => c.match(/\d+/g)!.slice(0, 3).map(Number))), [a, b] = pair.map(lum) as [number, number], button = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      const words = name === "a phone" || name === "a tablet on its side" ? await contrast(page, context) : 99
      if (out || button < 4.5 || words < 4.5) wrong.push(`${where}: ${out} out, button ${button.toFixed(1)}, words ${words.toFixed(1)}`)
      await page.evaluate(() => localStorage.removeItem("shown"))
    }
    if (is.away) await tell(page, { table: "home", id: "home", set: { away_from: null, away_to: null } })
  }
  expect([wrong, errors]).toEqual([[], []]); await context.close()
}, 240_000)
