// A photo and its plant leave the phone one after the other: the photo waits as long as its plant may still arrive, and no longer.
import type { BrowserContext, Page, Route } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { breakAt, fragile } from "./fragile.ts"
import { add, button, cut, DB, type House, look, openHouse, picture, rejoin, tab, tell, tellIn } from "./house.ts"

let house: House, elena: Page, nonni: string
const id = () => crypto.randomUUID(), at = (family: string) => ({ headers: { "x-home": family } }), own = (family: string) => (family === "home" ? "photos" : `photos-${family.replaceAll("-", "").slice(0, 24)}`)
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  nonni = ((await (await elena.request.post("/api/family", { data: { name: "Nonni", first: "Casa nostra" } })).json()) as { id: string }).id
}, 60_000)
afterAll(async () => { await house?.close() })

interface Plant { id: string; name: string; photo: string | null }
const plants = async (family = "home") => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] }, ...at(family) })).json()) as { rows: { plant: Plant[] } }).rows.plant
/** What the server answers for the photo of the plant with this name: 0 while it does not know the plant. */
async function photoOf(name: string): Promise<number> {
  const photo = (await plants()).find((p) => p.name === name)?.photo
  return photo ? (await elena.request.get(`/api/photo/${photo}`)).status() : 0
}
/** A new plant with its photo, from the first tap to the list. */
async function added(p: Page, name: string): Promise<void> {
  await p.goto("/add"); await p.locator("input[type=file][multiple]").setInputFiles(await picture(p)); await p.getByLabel("Nome della pianta").fill(name)
  await button(p, "Avanti").click(); await button(p, "Aggiungi la pianta").click()
  await p.getByRole("link").filter({ has: p.getByText(name, { exact: true }) }).waitFor()
}
/** A photo ready to leave, of a plant that this phone may not know. */
const ready = (p: Page, photo: string, plant: string, list = "photos") => p.evaluate(async ({ photo, plant, list }) => {
  const c = await caches.open(list), bytes = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" })
  for (const path of [`/api/photo/${photo}`, `/api/photo/${photo}?small`]) await c.put(path, new Response(bytes))
  localStorage.setItem(list, JSON.stringify([...JSON.parse(localStorage.getItem(list) ?? "[]") as object[], { id: photo, plant, at: Date.now() }]))
}, { photo, plant, list })
/** The photos that have not left, and whether the phone still has the bytes of this one. */
const left = (p: Page, photo: string, list = "photos") => p.evaluate(async ({ photo, list }) => [(JSON.parse(localStorage.getItem(list) ?? "[]") as { id: string }[]).some((w) => w.id === photo), (await (await caches.open(list)).match(`/api/photo/${photo}`)) !== undefined], { photo, list })
const refused = (p: Page, photo = "") => p.waitForResponse((r) => r.request().method() === "PUT" && r.url().includes(`/api/photo/${photo}`) && r.status() === 404, { timeout: 15_000 })
/** The server does not know the plant of this one, whatever it knows. */
const unknown = (c: BrowserContext, photo: string) => c.route(`**/api/photo/${photo}`, (r) => r.fulfill({ status: 404, json: { error: "unknown" } }))

test("a plant added without a network, then the storage does not answer: its photo waits for it", async () => {
  const { page, context } = await fragile(house, "Marta")
  await cut(context)
  await added(page, "Menta")
  // while the page changes Chrome lets a request through now and then: the plant would be known
  await page.evaluate(() => { window.fetch = () => Promise.reject(new TypeError("Failed to fetch")) })
  await breakAt(page, "open"); await page.goto("/")
  // the photo is on the phone and the plant cannot be read: the server knows nothing of it
  await Promise.all([refused(page), rejoin(context)])
  await breakAt(page, ""); await page.goto("/")
  await expect.poll(() => photoOf("Menta"), { timeout: 10_000 }).toBe(200)
  await context.close()
}, 40_000)

test("a plant waits in a window that was closed while another one was open: it leaves from there, with its photo", async () => {
  const { page, context } = await house.person("Nora"), other = await context.newPage()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await other.goto("/"); await other.locator("nav").waitFor()
  await cut(context)
  await added(page, "Salvia"); await page.close()
  await rejoin(context); await look(other)
  await expect.poll(() => photoOf("Salvia")).toBe(200)
  await context.close()
})

test("a photo of a plant that nobody knows goes, but not at the first no: another window may be adding the plant", async () => {
  const { page, context } = await house.person("Ada"), photo = id()
  // from the first no on, no exchange gets through until it is let: the phone may start one by itself
  let sent = 0, free = () => {}
  const until = new Promise<void>((r) => { free = r })
  await context.route("**/api/sync", async (r) => { if (sent) await until; await r.fallback() })
  await context.route(`**/api/photo/${photo}`, (r) => { if (r.request().method() === "PUT") sent++; return r.fallback() })
  await ready(page, photo, id())
  await Promise.all([refused(page, photo), page.evaluate(() => dispatchEvent(new Event("online")))])
  await page.waitForTimeout(200)
  expect(await left(page, photo)).toEqual([true, true])
  free(); await look(page)
  await expect.poll(() => left(page, photo)).toEqual([false, false])
  expect(sent).toBe(1)
  await context.close()
})

test("the server says that it does not know a plant this phone has: it asks for everything again, and believes what it hears", async () => {
  const { page, context } = await house.person("Luca"), photo = id(), plant = id(), asked: number[] = []
  await tell(elena, add("plant", { name: "Timo", pot: "small" }, plant)); await look(page); await page.getByText("Timo").waitFor()
  await unknown(context, photo); await ready(page, photo, plant)
  page.on("request", (r) => { if (r.url().endsWith("/api/sync")) asked.push((r.postDataJSON() as { since: number }).since) })
  await Promise.all([refused(page, photo), look(page)]); await look(page)
  expect(asked[0]).toBeGreaterThan(0); expect(asked.at(-1)).toBe(0)
  expect(await left(page, photo)).toEqual([true, true])
  await context.close()
})

test("a family that is not open: its photo stays while the phone has the plant, and goes when nobody knows it", async () => {
  const { page, context } = await house.person("Bruno"), plant = id(), [kept, lost] = [id(), id()]
  await page.request.post("/api/join", { data: { invite: ((await (await elena.request.post("/api/invite", { data: { name: "Bruno", role: "adult" }, ...at(nonni) })).json()) as { link: string }).link.split("/").at(-1) } })
  await tellIn(elena, nonni, add("plant", { name: "Aloe", pot: "small" }, plant))
  await page.goto(`/?family=${nonni}`); await page.getByText("Aloe").waitFor()
  await page.goto("/?family=home"); await page.locator("nav").waitFor()
  await unknown(context, kept)
  await ready(page, kept, plant, own(nonni)); await ready(page, lost, id(), own(nonni))
  await Promise.all([refused(page, lost), page.goto("/")])
  await expect.poll(async () => (await left(page, lost, own(nonni)))[0]).toBe(false)
  expect(await left(page, kept, own(nonni))).toEqual([true, true])
  await expect.poll(() => left(page, lost, own(nonni))).toEqual([false, false])
  await context.unroute(`**/api/photo/${kept}`); await page.goto("/")
  await expect.poll(async () => (await elena.request.get(`/api/photo/${kept}`, at(nonni))).status()).toBe(200)
  await context.close()
})

test("a family that is not open, on a phone that has no database for it: its photo leaves all the same", async () => {
  const { page, context } = await house.person("Carla"), plant = id(), photo = id()
  await page.request.post("/api/join", { data: { invite: ((await (await elena.request.post("/api/invite", { data: { name: "Carla", role: "adult" }, ...at(nonni) })).json()) as { link: string }).link.split("/").at(-1) } })
  await tellIn(elena, nonni, add("plant", { name: "Edera", pot: "small" }, plant))
  await page.goto(`/?family=${nonni}`); await page.getByText("Edera").waitFor()
  await page.goto("/?family=home"); await page.locator("nav").waitFor()
  // as if this family were open here: the page would find nothing of it in the instant before the photo is there, and forget it
  await page.evaluate((name) => new Promise<void>((held) => { void navigator.locks.request(name, { mode: "shared" }, () => new Promise<void>((free) => { addEventListener("pagehide", () => { free() }, { once: true }); held() })) }), own(nonni).replace("photos", "open"))
  await page.evaluate((name) => new Promise((done) => { indexedDB.deleteDatabase(name).onsuccess = done }), DB(nonni))
  await ready(page, photo, plant, own(nonni)); await page.goto("/")
  await expect.poll(async () => (await left(page, photo, own(nonni)))[0]).toBe(false)
  expect((await elena.request.get(`/api/photo/${photo}`, at(nonni))).status()).toBe(200)
  await context.close()
})

test("a request that never gets an answer holds back nothing: the next screen asks again", async () => {
  const { page, context } = await house.person("Olga"), img = page.getByRole("link").filter({ has: page.getByText("Felce", { exact: true }) }).locator("img")
  let dead = true, asked = 0
  await context.route("**/api/photo/**", (r) => { asked++; if (!dead) return r.fallback() })
  // one that this phone has never had
  await added(elena, "Felce"); await expect.poll(() => photoOf("Felce")).toBe(200)
  await page.goto("/plants"); await expect.poll(() => asked).toBeGreaterThan(0)
  dead = false; await page.waitForTimeout(5200)
  await tab(page, "Casa").click(); await page.getByRole("heading", { name: "Casa", exact: true }).waitFor(); await tab(page, "Piante").click()
  await img.waitFor()
  await context.close()
})

for (const [size, who, name] of [["photos", "Iris", "Ninfea"], ["the small one", "Olmo", "Loto"]] as const) test(`no room for ${size} and two windows: one that only the other window has is not taken for lost, until that window is gone`, async () => {
  const { page, context } = await house.person(who), plant = id(), photo = async () => (await plants()).find((p) => p.id === plant)!.photo
  await tell(elena, add("plant", { name, pot: "small" }, plant))
  await context.addInitScript((all) => { const put = Cache.prototype.put; Cache.prototype.put = function (at, r) { return all || String(at).endsWith("?small") ? Promise.reject(new DOMException("full", "QuotaExceededError")) : put.call(this, at, r) } }, size === "photos")
  await page.goto(`/plant/${plant}`); const other = await context.newPage(); await other.goto("/"); await other.locator("nav").waitFor()
  // the server cannot keep photos just now
  await context.route("**/api/photo/**", (r) => (r.request().method() === "PUT" ? r.fulfill({ status: 503, json: { error: "other" } }) : r.fallback()))
  await page.locator("input[type=file]").setInputFiles(await picture(page)); await page.locator(".photo.large img").waitFor()
  await expect.poll(photo).not.toBeNull()
  const one = await photo()
  await look(other); await other.waitForTimeout(300); await look(other); await other.waitForTimeout(300)
  expect(await photo()).toBe(one)
  await page.close()
  await expect.poll(async () => { await look(other); return photo() }).toBeNull()
  await context.close()
}, 40_000)

test("two windows send the same photos: one that the other has just sent is not taken for lost", async () => {
  const { page, context } = await house.person("Elio"), [first, second] = [id(), id()], photo = async (plant: string) => (await plants()).find((p) => p.id === plant)!.photo
  await tell(elena, add("plant", { name: "Calla", pot: "small" }, first), add("plant", { name: "Dalia", pot: "small" }, second))
  const refuse = (r: Route) => (r.request().method() === "PUT" ? r.fulfill({ status: 503, json: { error: "other" } }) : r.fallback()), take = async (plant: string) => { await page.locator("input[type=file]").setInputFiles(await picture(page)); await page.locator(".photo.large img").waitFor(); await expect.poll(() => photo(plant)).not.toBeNull() }
  await context.route("**/api/photo/**", refuse)
  await page.goto(`/plant/${first}`); await page.locator("nav, h1").first().waitFor(); await take(first)
  // there is room for the first one only
  await page.goto(`/plant/${second}`); await page.evaluate(() => { Cache.prototype.put = () => Promise.reject(new DOMException("full", "QuotaExceededError")) }); await take(second)
  const one = await photo(second), other = await context.newPage()
  let go = () => {}, asked = () => {}
  const free = new Promise<void>((r) => { go = r }), asking = new Promise<void>((r) => { asked = r })
  await other.route("**/api/photo/**", async (r) => { if (r.request().method() !== "PUT") return r.fallback(); asked(); await free; await r.continue() })
  await other.goto("/"); await asking
  await context.unroute("**/api/photo/**", refuse); await page.evaluate(() => dispatchEvent(new Event("online")))
  await expect.poll(() => page.evaluate(() => localStorage.getItem("photos"))).toBe("[]")
  go(); await other.waitForTimeout(500); await look(other); await other.waitForTimeout(300)
  expect([await photo(second), (await elena.request.get(`/api/photo/${one}`)).status()]).toEqual([one, 200])
  await context.close()
}, 40_000)
