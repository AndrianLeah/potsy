// The six formats: a phone, a tablet and a computer, each upright and on its side. Every page uses its screen, and none is wider than it.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Plant } from "../../shared/types.ts"
import { add, type House, look, openHouse, picture, tell, town } from "./house.ts"

const SIX = { "phone-V": [390, 844], "phone-H": [844, 390], "tablet-V": [820, 1180], "tablet-H": [1180, 820], "pc-H": [1440, 900], "pc-V": [1080, 1920] } as const
type Format = keyof typeof SIX
const DAY = 86_400_000, june = (y: number) => Date.UTC(y, 5, 10, 8), year = new Date().getUTCFullYear(), NOW = june(year) < Date.now() ? june(year) : june(year - 1)
let house: House, page: Page, errors: string[]
const ids: Record<string, string> = {}, id = (name: string) => (ids[name] = crypto.randomUUID())
beforeAll(async () => {
  house = await openHouse();
  ({ page, errors } = await house.person("Elena", { kind: "computer" }))
  await house.person("Bruno", { role: "young" }); await town(page); await page.request.put("/api/water", { data: { hardness: 32 } })
  const plant = (name: string, at: string, set: Partial<Plant>) => add("plant", { name, place: ids[at]!, pot: "medium", ...set }, id(name)), said = (name: string, kind: string, days: number, note?: string) => add("answer", { plant: ids[name], kind, at: NOW - days * DAY, ...(note && { note }) })
  await tell(page, add("place", { name: "Balcone", kind: "balcony", faces: "S", rain: 1, position: 1 }, id("Balcone")), add("place", { name: "Sala", kind: "room", faces: "E", position: 2 }, id("Sala")), add("place", { name: "Orto", kind: "garden", sun: 8, rain: 1, soil: "loam", position: 3 }, id("Orto")))
  await tell(page, plant("Basilico", "Balcone", { species: "Ocimum basilicum", type: "herb" }), plant("Rosmarino", "Balcone", { species: "Salvia rosmarinus", type: "mediterranean" }), plant("Menta", "Balcone", { species: "Mentha spicata", type: "herb" }), plant("Timo", "Balcone", { species: "Thymus vulgaris", type: "mediterranean" }),
    plant("Monstera", "Sala", { species: "Monstera deliciosa", type: "climber" }), plant("Potos", "Sala", { species: "Epipremnum aureum", type: "climber" }), plant("Ficus", "Sala", { species: "Ficus lyrata", type: "tropical" }), plant("Orchidea", "Sala", { species: "Phalaenopsis", type: "orchid", pot: "small" }), plant("Calatea", "Sala", { species: "Goeppertia makoyana", type: "tropical" }),
    plant("Pomodori", "Orto", { species: "Solanum lycopersicum", type: "fruitveg", pot: "ground", amount: "6" }))
  await tell(page, ...Object.keys(ids).slice(3).flatMap((name) => [400, 30, 16, 12].map((days) => said(name, "watered", days))), said("Potos", "trouble", 0.01, "webs.crawl.mites"), said("Pomodori", "planted", 24))
  for (const days of [50, 6]) {
    const shot = crypto.randomUUID(), { name, mimeType, buffer } = await picture(page, days > 9 ? "#a33" : "#3a3"), at = NOW - days * DAY
    await tell(page, add("answer", { plant: ids.Monstera, kind: "photo", at }, shot), { table: "plant", id: ids.Monstera, set: { photo: shot } })
    expect((await page.request.put(`/api/photo/${shot}`, { multipart: { plant: ids.Monstera!, at: String(at), small: { name, mimeType, buffer }, full: { name, mimeType, buffer } } })).ok()).toBe(true)
  }
  await page.clock.setSystemTime(NOW); await look(page)
}, 60_000)
afterAll(async () => { await house?.close() })

const size = (is: Format) => page.setViewportSize({ width: SIX[is][0], height: SIX[is][1] })
async function open(path: string, is?: Format): Promise<void> { if (is) await size(is); await page.goto(path); await page.locator("main > .page > *").first().waitFor() }
const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!
/** The left edges of what stands on the page, each once, in the order in which it is read. */
const edges = (selector: string) => page.locator(selector).evaluateAll((all) => [...new Set(all.filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().left)))])

test("no page leaves half of the screen empty: it begins at the left margin and goes on to the right", async () => {
  await size("tablet-H")
  for (const path of [`/plant/${ids.Monstera}/year`, `/plant/${ids.Potos}/help?cure=mites`, "/shopping", "/family", "/away", `/plant/${ids.Monstera}/photos`]) {
    await open(path)
    // beside a photo the title stands at the right of it
    const left = (await box(path.endsWith("/photos") ? ".photo.large" : "h1")).x, start = (await box("nav b")).x
    expect([path, Math.abs(left - start) <= 1]).toEqual([path, true])
    const { end, whole } = await page.evaluate(() => { return { whole: innerWidth - 48, end: Math.max(...[...document.querySelectorAll(".half > *")].map((e) => e.getBoundingClientRect().right)) - 24 } })
    expect([path, end / whole >= 0.8 || `${Math.round((end / whole) * 100)}%`]).toEqual([path, true])
  }
})

test("no page is wider than its screen, in any of the six", async () => {
  const wrong: string[] = [], plant = `/plant/${ids.Monstera}`, sick = `/plant/${ids.Potos}/help`
  for (const path of ["/", "/plants", "/home", "/add", "/add/names", "/add/where", "/month", "/shopping", "/settings", "/family", "/area", "/away", "/bin", "/sources", "/place/new", `/place/${ids.Balcone}`, `/place/${ids.Balcone}/edit`, `/place/${ids.Orto}/sow`, plant, `${plant}/edit`, `${plant}/year`, `${plant}/photos`, sick, `${sick}?see=yellow.fall`, `${sick}?see=yellow.fall.gnats&said=wetsoil.firm`, `${sick}?cure=mites`, `${sick}?better=mites`, `/today/${ids.Basilico}`]) {
    await open(path)
    for (const is of Object.keys(SIX) as Format[]) { await size(is); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) wrong.push(`${path}, ${is}: ${over} too wide`) }
  }
  expect(wrong).toEqual([])
}, 60_000)

test("nothing went wrong meanwhile", () => { expect(errors).toEqual([]) })
