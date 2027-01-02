// The real app and server on this PC, with an empty database of its own, and Chrome to drive them.
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type Browser, type BrowserContext, type BrowserContextOptions, chromium, type Page, type Locator } from "playwright-core"
import { unstable_startWorker } from "wrangler"
import { newKeys } from "../../scripts/keys.ts"
import { dayNumber, isoDay, localTime } from "../../shared/day.ts"
import type { Hour } from "../../shared/hours.ts"
import type { Exchange } from "../../shared/types.ts"

export const SETUP = "a-setup-code-for-the-app-tests"
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } satisfies BrowserContextOptions
export const DEVICES = {
  iphone: { ...phone, userAgent: IPHONE },
  android: { ...phone, userAgent: ANDROID },
  computer: { viewport: { width: 1280, height: 832 } },
} satisfies Record<string, BrowserContextOptions>

export interface Device { page: Page; context: BrowserContext; errors: string[] }
/** A day of the pretend weather: water evaporated, rain, light, lowest and highest temperature. */
interface Day { et0: number; rain: number; radiation: number; tmin: number; tmax: number }
export interface House {
  url: string
  browser: Browser
  /** What Open-Meteo says of each day, counted from today; the others are typical ones, on which a day counts for a day. */
  sky: Record<number, Partial<Day>>
  /** What it says of each hour, by the moment in which it begins. Without it the service gives no hours, and the app goes on with the days. */
  hours?: (at: number) => Partial<Omit<Hour, "at">>
  /** What was asked of the world outside. No test calls the real one. */
  asked: URL[]
  /** What Pl@ntNet says of each photo, in turn: names with how sure it is, or the number of an error. After the last it knows none. */
  names: (Record<string, number> | number)[]
  /** The photos it was sent. Until `slow` settles it does not answer. */
  photos: Buffer[]
  slow: Promise<void>
  /** A new device that has never seen the app. */
  device(kind: keyof typeof DEVICES, more?: BrowserContextOptions): Promise<Device>
  /** A device where this person is in, at the app's first screen. The first person makes the home, the others are invited; a name used again is a second device of theirs. */
  person(name: string, how?: { kind?: keyof typeof DEVICES; role?: "adult" | "young"; more?: BrowserContextOptions }): Promise<Device>
  close(): Promise<void>
}

export async function openHouse(): Promise<House> {
  const dir = mkdtempSync(join(tmpdir(), "potsy-"))
  for (const db of ["DB", "PHOTOS"]) {
    const made = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "migrations", "apply", db, "--local", "--persist-to", dir], { encoding: "utf8", env: { ...process.env, CI: "1" } })
    if (made.status) throw new Error(made.stderr || made.stdout)
  }
  const sky: House["sky"] = {}, asked: URL[] = []
  const names: House["names"] = [], photos: House["photos"] = []
  const outside = async (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    asked.push(url)
    if (url.hostname === "my-api.plantnet.org") {
      photos.push(Buffer.from(await ((await request.formData()).get("images") as File).arrayBuffer()))
      const is = names.shift() ?? 404
      await house.slow
      if (typeof is === "number") return Response.json({ message: is === 404 ? "Species not found" : "no" }, { status: is })
      return Response.json({ results: Object.entries(is).map(([scientificNameWithoutAuthor, score]) => ({ score, species: { scientificNameWithoutAuthor, genus: { scientificNameWithoutAuthor: scientificNameWithoutAuthor.split(" ")[0] }, family: { scientificNameWithoutAuthor: FAMILY[scientificNameWithoutAuthor.split(" ")[0]!] } } })) })
    }
    // until the 20th of March and from the 23rd of November it freezes
    if (url.hostname === "archive-api.open-meteo.com") { const from = dayNumber(url.searchParams.get("start_date")!), time = Array.from({ length: dayNumber(url.searchParams.get("end_date")!) - from + 1 }, (_, i) => isoDay(from + i)); return Response.json({ daily: { time, temperature_2m_min: time.map((d) => (d.slice(5) <= "03-20" || d.slice(5) >= "11-23" ? -1 : 8)) } }) }
    if (url.hostname === "geocoding-api.open-meteo.com") return Response.json(TOWNS(url.searchParams.get("name")!))
    if (url.hostname !== "api.open-meteo.com") return new Response("nobody plays this one", { status: 500 })
    if (url.searchParams.has("hourly")) {
      const { hours } = house
      if (!hours) return new Response("no hours", { status: 500 })
      const from = (Math.floor(Date.now() / 86_400_000) - Number(url.searchParams.get("past_days"))) * 86_400_000, all = Array.from({ length: 240 }, (_, i) => from + i * 3_600_000)
      // theirs are of the hour that ends at its time, but for the temperature and the damp
      const of = (k: keyof Omit<Hour, "at">, before = 0) => all.map((at) => ({ t: 15, code: 1, gust: 15, rain: 0, snow: 0, wet: 55, ...hours(at - before * 3_600_000) })[k])
      return Response.json({ hourly: { time: all.map((at) => at / 1000), temperature_2m: of("t"), weather_code: of("code", 1), wind_gusts_10m: of("gust", 1), precipitation: of("rain", 1), snowfall: of("snow", 1), relative_humidity_2m: of("wet") } })
    }
    const past = Number(url.searchParams.get("past_days")), days = Array.from({ length: past + Number(url.searchParams.get("forecast_days")) }, (_, i) => i - past)
    const today = dayNumber(localTime(new Date(), url.searchParams.get("timezone")!).day), of = (k: keyof Day) => days.map((n) => ({ et0: 3.5, rain: 0, radiation: 13.3, tmin: 14, tmax: 22, ...sky[n] })[k])
    return Response.json({ daily: { time: days.map((n) => isoDay(today + n)), et0_fao_evapotranspiration: of("et0"), precipitation_sum: of("rain"), shortwave_radiation_sum: of("radiation"), temperature_2m_min: of("tmin"), temperature_2m_max: of("tmax") } })
  }
  const worker = await unstable_startWorker({
    config: "wrangler.jsonc",
    bindings: Object.fromEntries(Object.entries({ SETUP_CODE: SETUP, PLANTNET_KEY: "a-key-for-the-app-tests", COPY_REPO: "", COPY_KEY: "", ...(await newKeys()) }).map(([k, value]) => [k, { type: "plain_text" as const, value }])),
    dev: { server: { port: 0 }, inspector: false, persist: dir, watch: false, logLevel: "error", outboundService: (request) => outside(request as never) as never },
  })
  const url = (await worker.url).origin.replace("127.0.0.1", "localhost")
  const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--disable-gpu"] })
  const people = new Map<string, Page>()
  const house: House = {
    url, browser, sky, asked, names, photos, slow: Promise.resolve(),
    async person(name, { kind = "android", role = "adult", more } = {}) {
      const made = await house.device(kind, more), { page } = made, [first] = people.values(), known = people.get(name)
      const ask = async (from: Page, path: string, data: object) => { const r = await from.request.post(path, { data }); if (!r.ok()) throw new Error(`${path}: ${await r.text()}`); return (await r.json()) as Record<string, string> }
      const who = { name, device: { iphone: "iPhone", android: "Android", computer: "Computer" }[kind], lang: "it" }
      if (!first) await ask(page, "/api/home", { setup: SETUP, ...who })
      else if (known) await ask(page, "/api/pin/use", { pin: (await ask(known, "/api/pin", {})).pin, ...who })
      else await ask(page, "/api/join", { invite: (await ask(first, "/api/invite", { name, role })).link!.split("/").at(-1), ...who })
      if (!known) people.set(name, page)
      await page.goto("/")
      await page.locator("nav").waitFor()
      return made
    },
    async device(kind, more = {}) {
      const context = await browser.newContext({ baseURL: url, locale: "it-IT", ...DEVICES[kind], ...more }), shut = context.close.bind(context)
      // an answer that a test pretends may still be on its way: closing is no error of it
      context.close = async (how) => { await Promise.all(context.pages().map((p) => p.unrouteAll({ behavior: "ignoreErrors" }))); await shut(how) }
      const page = await context.newPage(), errors: string[] = []
      page.setDefaultTimeout(5000)
      // what covers the page for a warning goes as it does for a person, whenever it stands in the way
      const storm = page.locator("dialog.storm")
      await page.addLocatorHandler(storm, () => storm.locator("button").click())
      page.on("pageerror", (e) => errors.push(String(e)))
      page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d|ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(`${m.text()} ${m.location().url}`) })
      return { page, context, errors }
    },
    async close() {
      await Promise.all(browser.contexts().map((c) => c.close()))
      await browser.close()
      await worker.dispose()
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    },
  }
  return house
}

/** Of the genera that the tests ask for together. */
const FAMILY: Record<string, string> = { Rosa: "Rosaceae", Rubus: "Rosaceae", Malus: "Rosaceae", Felicia: "Asteraceae", Bellis: "Asteraceae", Aster: "Asteraceae" }
export const MILANO = { name: "Milano", lat: 45.46, lon: 9.19, tz: "Europe/Rome" }
const TOWNS = (name: string) => (name.startsWith("Mila") ? { results: [{ id: 1, name: "Milano", latitude: 45.46427, longitude: 9.18951, admin1: "Lombardia", country: "Italia", timezone: "Europe/Rome" }, { id: 2, name: "Milano Marittima", latitude: 44.27, longitude: 12.35, admin1: "Emilia-Romagna", country: "Italia", timezone: "Europe/Rome" }] } : {})
/** The home is in Milano, and the server asks for its weather now. */
export async function town(p: Page): Promise<void> { const r = await p.request.put("/api/town", { data: MILANO }); if (!r.ok()) throw new Error(await r.text()) }

/** Waits for the app's first screen and says whose phone it is. */
export async function inside(p: Page): Promise<string> {
  await p.getByRole("heading", { name: "Oggi", exact: true }).waitFor()
  return p.evaluate(() => (JSON.parse(localStorage.getItem("me")!) as { name: string }).name)
}
export const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
export const tab = (p: Page, name: string) => p.locator("nav").getByRole("link", { name, exact: true })
/** Has this phone ask the server now, as when it is opened again. */
export async function look(p: Page): Promise<void> {
  await Promise.all([p.waitForResponse("**/api/sync"), p.evaluate(() => dispatchEvent(new Event("online")))])
}
/** Without a network. After a change of page Chrome lets a request through now and then, so the server is out of reach as well. */
export const cut = async (c: BrowserContext) => { await c.route("**/api/**", (r) => r.abort("internetdisconnected")); await c.setOffline(true) }
export const rejoin = async (c: BrowserContext) => { await c.unroute("**/api/**"); await c.setOffline(false) }
/** What the copy of a family that is not the first is called on the phone. */
export const DB = (family: string) => `potsy-${family.replaceAll("-", "").slice(0, 24)}`
/** How many rows this phone keeps, by kind. */
export const kept = (p: Page, name = "potsy") => p.evaluate((name) => new Promise<Record<string, number>>((done) => {
  const asked = indexedDB.open(name)
  asked.onsuccess = async () => {
    const db = asked.result, out: Record<string, number> = {}
    for (const s of db.objectStoreNames) await new Promise<void>((next) => { const r = db.transaction(s).objectStore(s).count(); r.onsuccess = () => { out[s] = r.result; next() } })
    db.close(); done(out)
  }
}), name)
/** Waits until everything done on this phone has reached the server. */
export async function sent(p: Page, name = "potsy"): Promise<void> { while ((await kept(p, name)).waiting) await p.waitForTimeout(50) }
/** Puts rows in the home as another phone would. */
export const tell = (p: Page, ...changes: object[]): Promise<void> => tellIn(p, "home", ...changes)
export async function tellIn(p: Page, family: string, ...changes: object[]): Promise<void> {
  const r = await p.request.post("/api/sync", { data: { since: 0, changes }, headers: { "x-home": family } }), { refused } = (await r.json()) as { refused: string[] }
  if (refused.length) throw new Error(`refused: ${refused.join(", ")}`)
}
export const add = (table: string, set: object, id: string = crypto.randomUUID()) => ({ table, id, add: true, set })
/** A small photo of one colour, to choose where a file is asked for: upright, as a phone takes them. */
export async function picture(p: Page, colour = "#3a3"): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const bytes = await p.evaluate(async (colour) => {
    const c = Object.assign(document.createElement("canvas"), { width: 600, height: 900 }), pen = c.getContext("2d")!
    pen.fillStyle = colour; pen.fillRect(0, 0, 600, 900)
    return Array.from(new Uint8Array(await (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg")))!.arrayBuffer()))
  }, colour)
  return { name: "p.jpg", mimeType: "image/jpeg", buffer: Buffer.from(bytes) }
}
/** What a circle shows: the colour in the middle of a photo, the name of a drawing, or a letter. */
export const shows = (where: Locator) => where.locator(".avatar").first().evaluate(async (e) => {
  const img = e.querySelector("img")
  if (!img) return e.querySelector<SVGElement>("svg")?.dataset.drawing ?? e.textContent
  await img.decode()
  const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  pen.drawImage(img, img.naturalWidth / 2, img.naturalHeight / 2, 1, 1, 0, 0, 1, 1)
  return `#${[...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => Math.round(v / 17).toString(16)).join("")}`
})
/** What the server says of the nightly copies and of a newer version, from now on, to this phone. */
export async function copies(p: Page, set: { copied?: number | null; photos?: number; newest?: string | null }): Promise<void> {
  await p.unroute("**/api/sync")
  await p.route("**/api/sync", async (r) => {
    const family = r.request().headers()["x-home"], all = (await (await r.fetch()).json()) as Exchange, whole = (await (await p.request.post("/api/sync", { data: { since: 0, changes: [] }, ...(family && { headers: { "x-home": family } }) })).json()) as Exchange
    // a test that has moved on has closed this request already
    await r.fulfill({ json: { ...all, rows: { ...all.rows, home: whole.rows.home.map((h) => ({ ...h, ...set })) } } }).catch(() => {})
  })
}
