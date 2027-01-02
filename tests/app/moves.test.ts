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

test("the photo leaves the list and comes back to it without a jump, upright and with a mark that sticks out", async () => {
  const fern = crypto.randomUUID(), shot = crypto.randomUUID(), at = Date.now()
  const buffer = Buffer.from(await elena.evaluate(async () => {
    const c = Object.assign(document.createElement("canvas"), { width: 180, height: 240 }), pen = c.getContext("2d")!
    for (let i = 0; i < 12; i++) { pen.fillStyle = `hsl(${i * 30} 80% 50%)`; pen.fillRect(0, i * 20, 180, 20) }
    return Array.from(new Uint8Array(await (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg")))!.arrayBuffer()))
  })), file = { name: "p.jpg", mimeType: "image/jpeg", buffer }
  await tell(elena, add("plant", { name: "Felce", pot: "small" }, fern), add("answer", { plant: fern, kind: "photo", at }, shot), { table: "plant", id: fern, set: { photo: shot } }, add("answer", { plant: fern, kind: "watered", at }))
  expect((await elena.request.put(`/api/photo/${shot}`, { multipart: { plant: fern, at: String(at), small: file, full: file } })).ok()).toBe(true)
  await look(elena); await tab(elena, "Piante").click()
  const row = elena.locator(`a[href="/plant/${fern}"]`), photo = row.locator(".photo")
  await photo.locator("img").waitFor(); await photo.locator(".mark").waitFor(); await photo.evaluate((e) => { e.scrollIntoView({ block: "center" }) })
  expect(await photo.boundingBox()).toMatchObject({ width: 56, height: 72 })
  const r = (await photo.boundingBox())!, clip = { x: 0, y: r.y - 24, width: r.x + r.width + 48, height: r.height + 48 }, shoot = async () => (await elena.screenshot({ clip })).toString("base64")
  /** How many of a hundred dots are of clearly another colour. */
  const other = (a: string, b: string) => elena.evaluate(async (two) => {
    const [x, y] = await Promise.all(two.map(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const pen = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height }).getContext("2d")!; pen.drawImage(i, 0, 0); return pen.getImageData(0, 0, i.width, i.height).data }))
    let n = 0
    for (let i = 0; i < x!.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(x![i + k]! - y![i + k]!) > 48)) n++
    return (n * 400) / x!.length
  }, [a, b])
  // each change of page stops where it is told, to be looked at
  await elena.evaluate(() => {
    const real = document.startViewTransition.bind(document), w = window as unknown as { stop: (end: boolean) => Promise<void>; go: () => Promise<void> }
    document.startViewTransition = (change) => {
      const is = real(change), all = () => document.getAnimations().filter((a) => (a.effect as KeyframeEffect).pseudoElement?.startsWith("::view-transition")), held = is.ready.then(() => { for (const a of all()) a.pause() })
      w.stop = async (end) => { await held; for (const a of all()) a.currentTime = end ? Number(a.effect!.getComputedTiming().endTime) - 0.01 : 0 }
      w.go = async () => { for (const a of all()) a.finish(); await is.finished }
      return is
    }
  })
  const stop = (end: boolean) => elena.evaluate((end) => (window as unknown as { stop: (end: boolean) => Promise<void> }).stop(end), end), go = () => elena.evaluate(() => (window as unknown as { go: () => Promise<void> }).go())
  const list = await shoot()
  await row.click(); await elena.waitForFunction(() => "stop" in window); await stop(false)
  expect(await other(list, await shoot())).toBeLessThan(1)
  await go(); await elena.getByRole("heading", { name: "Felce" }).waitFor()
  await elena.evaluate(() => { delete (window as unknown as { stop?: unknown }).stop })
  await button(elena, "Indietro").click(); await elena.waitForFunction(() => "stop" in window); await stop(true)
  const last = await shoot()
  await go()
  expect(await other(last, await shoot())).toBeLessThan(1)
  expect(await other(list, await shoot())).toBeLessThan(1)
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
