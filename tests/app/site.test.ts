// The website in a real browser: the walk from night to day, what can be touched, and that it is all there without motion or scripts.
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { extname, join } from "node:path"
import { type Browser, type BrowserContextOptions, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { build } from "../../site/build.ts"

const dir = mkdtempSync(join(tmpdir(), "potsy-site-")), KIND: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" }
let server: Server, browser: Browser, url: string
beforeAll(async () => {
  await build(dir)
  server = createServer((q, a) => {
    const path = new URL(q.url!, "http://x").pathname.replace(/^\/potsy\//, "/").replace(/\/$/, "/index.html")
    try { const body = readFileSync(join(dir, path)); a.writeHead(200, { "content-type": KIND[extname(path)] ?? "text/plain" }).end(body) } catch { a.writeHead(404).end() }
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/potsy/`
  browser = await chromium.launch({ channel: "chrome" })
}, 60_000)
afterAll(async () => { await browser?.close(); server?.close(); rmSync(dir, { recursive: true, force: true }) })

const errors: string[] = []
async function open(width: number, height: number, more: BrowserContextOptions = {}, path = ""): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width, height }, ...more })).newPage()
  page.setDefaultTimeout(5000)
  page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) }); page.on("requestfailed", (r) => errors.push(r.url()))
  await page.goto(url + path); await page.evaluate(() => document.fonts.ready)
  return page
}
/** Scrolls until this chapter of the walk stands in front. The page follows at its next frame, which a busy computer draws late. */
const walk = async (page: Page, chapter: number) => { await page.evaluate(async (i) => { const w = document.querySelector<HTMLElement>(".walk")!; scrollTo({ top: w.offsetTop + (w.offsetHeight - innerHeight) * i / 5, behavior: "instant" }); for (let n = 0; n < 3; n++) await new Promise(requestAnimationFrame) }, chapter); await still(page) }
/** Until what grows, rises or turns has done so; what goes on for ever, like the snow, is not waited for. */
const quick = async (page: Page) => { const c = await page.context().newCDPSession(page); await c.send("Animation.enable"); await c.send("Animation.setPlaybackRate", { playbackRate: 10 }) }
const still = async (page: Page) => { await page.waitForTimeout(150); await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect!.getComputedTiming().endTime === Infinity)) }
const SIZES = [[1440, 900], [1920, 1080], [1024, 768], [820, 1180], [390, 844], [390, 664], [360, 640]] as const

/** How well the words of an element are told from what is behind them: 4.5 and more is easy to read. */
const contrast = (page: Page, words: string, behind: string) => page.evaluate(([words, behind]) => {
  const light = (rgb: string) => { const [r, g, b] = rgb.match(/[\d.]+/g)!.map((n) => { const c = Number(n) / (rgb.startsWith("rgb") ? 255 : 1); return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }) as [number, number, number]; return .2126 * r + .7152 * g + .0722 * b }
  const a = light(getComputedStyle(document.querySelector(words)!).color), b = light(getComputedStyle(document.querySelector(behind)!).backgroundColor)
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
}, [words, behind] as const)
/** Words that are cut by the window, that lie over other words or over something drawn, and buttons too small for a finger. */
const measure = (page: Page) => page.evaluate(() => {
  const out: string[] = [], w = document.documentElement.clientWidth, seen = (e: Element) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e), cut = e.closest(".stage")?.getBoundingClientRect(); return (!cut || r.top < cut.bottom && r.bottom > cut.top) && r.width > 1 && c.visibility !== "hidden" && Number(c.opacity) > .1 && r.right > 1 && r.left < w - 1 && r.bottom > 0 && r.top < innerHeight }
  if (document.documentElement.scrollWidth > w) out.push(`scrolls sideways: ${document.documentElement.scrollWidth} in ${w}`)
  const text = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
  const words = [...document.querySelectorAll("h1, h2, h3, .words p, .note, .stone > *, .button")].filter(seen).map((e) => ({ e, name: (e as HTMLElement).innerText.trim().replace(/\s+/g, " ").slice(0, 40), r: e.matches(".note, .button") ? e.getBoundingClientRect() : text(e) })).filter((x) => x.name)
  for (const e of document.querySelectorAll(".scene h1, .scene h2")) if (seen(e) && text(e).height > 2.4 * parseFloat(getComputedStyle(e).fontSize)) out.push(`on more lines than it was written: ${(e as HTMLElement).innerText}`)
  for (const e of document.querySelectorAll(".part .pot")) if (seen(e) && e.closest(".back") && e.getBoundingClientRect().right > w) out.push("a pot is cut at the side")
  for (const { name, r } of words) if (r.left < 7 || r.right > w - 7) out.push(`cut at the side: ${name} (${Math.round(r.left)} to ${Math.round(r.right)} of ${w})`)
  const hit = (a: DOMRect, b: DOMRect, by = 2) => a.left < b.right - by && b.left < a.right - by && a.top < b.bottom - by && b.top < a.bottom - by
  words.forEach((a, i) => { for (const b of words.slice(i + 1)) if (!a.e.contains(b.e) && !b.e.contains(a.e) && !(a.e.closest("nav") || b.e.closest("nav")) && hit(a.r, b.r)) out.push(`over each other: ${a.name} / ${b.name}`) })
  const drawn = [...document.querySelectorAll(".plant .leaf, .plant .pot, .stone, .moon, .sun, .can, .case")].filter(seen).filter((e) => !e.closest(".grave:not(.back) .root"))
  for (const a of words) for (const d of drawn) if (!d.contains(a.e) && !a.e.closest("nav") && !(a.e.closest(".stone") && d.matches(".moon, .sun")) && hit(a.r, d.getBoundingClientRect(), 3)) { out.push(`over something drawn: ${a.name} / ${d.getAttribute("class")}`); break }
  const stars = [...document.querySelectorAll(".stars")].filter((s) => getComputedStyle(s).display !== "none" && Number(getComputedStyle(s).opacity) > .1).flatMap((s) => [...s.children].map((c) => c.getBoundingClientRect()))
  for (const a of words) if (!a.e.closest("nav") && !a.e.matches(".note, .button") && !a.e.closest(".stone, .note")) { const n = stars.filter((s) => hit(a.r, s, 0)).length; if (n) out.push(`${n} stars among the words: ${a.name}`) }
  for (const e of document.querySelectorAll("a, button, input")) if (seen(e)) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) out.push(`too small to touch: ${(e as HTMLElement).innerText.slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`) }
  return [...new Set(out)]
})

// three windows at a time: one after the other they take minutes
test("on every size each chapter is whole, and no words lie over anything", async () => {
  const faults: string[] = [], jobs = ["", "it/"].flatMap((path) => SIZES.map((size) => ({ path, size })))
  const one = async ({ path, size: [width, height] }: (typeof jobs)[number]) => {
    const page = await open(width, height, width < 500 ? { hasTouch: true, isMobile: true } : {}, path), where = `${path}${width}x${height}`; await quick(page)
    for (let i = 0; i < 6; i++) {
      await walk(page, i); faults.push(...(await measure(page)).map((f) => `${where}, ${i}: ${f}`))
      const h = await page.locator(".scene").nth(i).locator("h1, h2").boundingBox()
      if (!h || h.y < 48 || h.x < 0 || h.x + h.width > width) faults.push(`${where}, ${i}: its title is not in sight`)
      if (i === 3) { await page.locator(".can.pours").waitFor(); await still(page); faults.push(...(await measure(page)).map((f) => `${where}, pouring: ${f}`)) }
    }
    for (const id of ["today", "yours", "install", "update", "last"]) { await page.evaluate((id) => document.getElementById(id)!.scrollIntoView({ behavior: "instant" }), id); await still(page); faults.push(...(await measure(page)).map((f) => `${where}, ${id}: ${f}`)) }
    await page.context().close()
  }
  await Promise.all([0, 1, 2].map(async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await one(job) }))
  expect(faults.sort()).toEqual([])
}, 120_000)

test("a stone that is touched gives its plant back and says what would have saved it; with the last one it is morning", async () => {
  const page = await open(1440, 900), line = page.locator("[data-line]"), stones = page.locator(".hero button.stone"), before = await line.textContent()
  const sky = () => page.evaluate(() => getComputedStyle(document.querySelector(".stage")!).backgroundColor), night = await sky()
  await stones.nth(1).click()
  await expect.poll(() => line.textContent()).not.toBe(before)
  await expect.poll(() => page.locator(".hero .grave").nth(1).getAttribute("class")).toContain("back")
  expect(await sky()).toBe(night)
  for (const i of [0, 2, 3]) await stones.nth(i).click()
  await expect.poll(sky).not.toBe(night)
  await expect.poll(() => line.textContent()).toMatch(/back/)
  await page.waitForTimeout(2200)
  for (const words of [".hero h1", "[data-line]"]) expect(await contrast(page, words, ".stage")).toBeGreaterThan(4.5)
  expect(await measure(page)).toEqual([])
  // and it stays morning for whoever walks on
  const morning = await sky(); await walk(page, 1)
  expect(await sky()).toBe(morning); expect(await measure(page)).toEqual([])
  await page.context().close()
})

test("scrolling is a walk: the night passes, and who has been read about is back", async () => {
  const page = await open(1440, 900)
  const light = () => page.evaluate(() => getComputedStyle(document.querySelector(".stage")!).backgroundColor.match(/\d+/g)!.map(Number).reduce((a, b) => a + b))
  const seen: number[] = []
  for (let i = 0; i < 6; i++) { await walk(page, i); seen.push(await light()) }
  expect([...seen].sort((a, b) => a - b)).toEqual(seen)
  await walk(page, 0)
  expect(await page.locator(".hero .grave.back").count()).toBe(4)
  // the menu leads to a place in the walk
  await page.getByRole("link", { name: "What it does", exact: true }).click(); await page.waitForTimeout(1500)
  expect((await page.locator(".scene").nth(1).locator("h2").boundingBox())!.x).toBeGreaterThan(0)
  await page.context().close()
})

test("the day on the phone: three taps and it is done, in the seconds it really took", async () => {
  const page = await open(390, 844, { hasTouch: true, isMobile: true }), day = page.locator("#today")
  await day.scrollIntoViewIfNeeded()
  for (let left = 3; left; left--) { await day.getByRole("button", { name: /^Watered/ }).first().click(); await page.waitForTimeout(250) }
  await expect.poll(() => day.locator("[data-said]").textContent()).toMatch(/\d+ seconds?/)
  expect(await day.locator("[data-check]").textContent()).toBe("All done, see you tomorrow")
  // one taken back is again to do
  await day.getByRole("button", { name: /^Undo/ }).first().click()
  expect(await day.getByRole("button", { name: /^Watered/ }).count()).toBe(1)
  await page.context().close()
})

test("the plant somebody lost: its name on the stone, what saves the next one, and that name on the way to install", async () => {
  const page = await open(1440, 900), yours = page.locator("#yours"), asked: string[] = []
  await yours.scrollIntoViewIfNeeded()
  page.on("request", (r) => asked.push(r.url()))
  await yours.getByRole("textbox").fill("Gino <b>")
  expect(await yours.locator(".stone b").textContent()).toBe("Gino <b>")
  await yours.getByRole("button", { name: "Too much water" }).click()
  await page.waitForTimeout(400)
  expect(await contrast(page, "[data-cause][aria-pressed=true]", "[data-cause][aria-pressed=true]")).toBeGreaterThan(4.5)
  await expect.poll(() => yours.locator("[data-answer]").textContent()).toMatch(/how fast each pot dries/)
  await yours.getByRole("link", { name: "Start again with Gino <b>" }).click()
  await page.waitForTimeout(900)
  expect((await page.locator("#install h2").textContent())!.replace(/\s+/g, " ")).toBe("Start again with Gino <b>.")
  expect(await page.locator("#install .tag").textContent()).toBe("Gino <b>")
  // the name stays on this page
  expect(asked.filter((u) => /gino/i.test(u))).toEqual([])
  expect(page.url()).not.toMatch(/gino/i)
  await page.context().close()
})

test("on a phone the name is cut into a stone that is in sight while it is written", async () => {
  const page = await open(390, 844, { hasTouch: true, isMobile: true }), field = page.locator("#yours input")
  await field.scrollIntoViewIfNeeded(); await field.fill("Gino")
  const stone = (await page.locator("#yours .stone").boundingBox())!, box = (await field.boundingBox())!
  expect(stone.y + stone.height).toBeLessThanOrEqual(box.y); expect(box.y + box.height - stone.y).toBeLessThan(400)
  await page.context().close()
})

test("the command to give to Cloudflare is copied with one tap", async () => {
  const page = await open(1440, 900, { permissions: ["clipboard-read", "clipboard-write"] })
  await page.locator("#install").getByRole("button", { name: /Copy/ }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("npm run setup")
  await page.context().close()
})

test("with less motion every plant is there and nothing moves; a stone still gives its plant back", async () => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    const page = await open(width, height, { reducedMotion: "reduce" })
    expect(await page.evaluate(() => document.documentElement.classList.contains("walks"))).toBe(false)
    expect(await page.locator(".scene:not(.hero) .grave:not(.back)").count()).toBe(0)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    await page.locator(".hero .basil .stone").click()
    expect(await page.locator(".hero .grave.back").count()).toBe(1)
    await page.context().close()
  }
})

test("without scripts, and on a phone on its side, all the words are there to read", async () => {
  for (const [width, height, more] of [[1440, 900, { javaScriptEnabled: false }], [390, 844, { javaScriptEnabled: false }], [844, 390, {}]] as const) {
    const page = await (await browser.newContext({ viewport: { width, height }, ...more })).newPage()
    await page.goto(url)
    for (const h of await page.locator("h1:visible, h2:visible").all()) { const b = await h.boundingBox(); expect([width, await h.innerText(), !!b && b.x >= 0 && b.x + b.width <= width]).toEqual([width, await h.innerText(), true]) }
    await page.context().close()
  }
})

test("no error along the way", () => { expect(errors).toEqual([]) })
