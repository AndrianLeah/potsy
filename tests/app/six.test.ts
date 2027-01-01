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

test("what had no drawing follows the same rules: a person, a family, and the plants that are being added", async () => {
  const me = (await (await page.request.get("/api/me")).json()) as { id: string }
  await page.route("**/api/recognise", (r) => r.fulfill({ json: { guesses: [{ species: "Hoya carnosa", score: 0.9 }] } }))
  await open("/add", "tablet-H"); await page.locator("input[type=file]").first().setInputFiles(await picture(page)); await page.waitForURL("**/add/names"); await page.getByText("Hoya carnosa").waitFor()
  for (const is of ["tablet-V", "tablet-H", "pc-H", "pc-V", "phone-H"] as const) for (const [path, title] of [[`/family/${me.id}`, "h1"], ["/family/new", "h1"], ["/family/edit", "h1"], ["/add/names", "h1"], ["/add/where", "h1"]] as const) {
    await open(path, is)
    const two = await edges(".page > .half"), right = await page.evaluate(() => Math.max(...[...document.querySelectorAll(".page > .half > *")].map((e) => e.getBoundingClientRect().right)))
    const start = is === "phone-H" ? undefined : (await box("nav b")).x
    expect([is, path, two.length >= (path === "/family/edit" ? 1 : 2), right <= SIX[is][0]]).toEqual([is, path, true, true])
    if (start !== undefined) { expect([is, path, Math.abs((await box(title)).x - start) <= 1]).toEqual([is, path, true]); expect([is, path, Math.max(...two) > SIX[is][0] * 0.35]).toEqual([is, path, true]) }
  }
  await page.unroute("**/api/recognise"); await open("/add/names"); await page.evaluate(() => { localStorage.removeItem("adding") }); expect(errors).toEqual([])
}, 30_000)

const sections = () => [`/plant/${ids.Monstera}/year`, `/plant/${ids.Potos}/help`, `/plant/${ids.Potos}/help?cure=mites`, "/settings"]
test("what has many small groups stands in columns, and the Tab key goes down one and then the next", async () => {
  for (const [is, columns] of [["tablet-H", 3], ["tablet-V", 2], ["phone-H", 2]] as const) for (const path of sections()) {
    await open(path, is)
    expect([is, path, (await edges(".half > *")).length]).toEqual([is, path, columns])
    const back = await page.locator("main").evaluate((main) => {
      const lefts = [...new Set([...main.querySelectorAll(".half > *")].map((e) => Math.round(e.getBoundingClientRect().left)))], column = (r: DOMRect) => lefts.filter((x) => x <= r.left + 1).length
      const all = [...main.querySelectorAll("button, a, input, select")].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect())
      // never to a column before, and never up in the same one
      return all.filter((r, i) => { const b = all[i - 1]; return b && (column(r) < column(b) || (column(r) === column(b) && r.bottom <= b.top)) }).length
    })
    expect([is, path, back]).toEqual([is, path, 0])
  }
})

test("a group that grows when it is touched does not send the others to another column", async () => {
  for (const is of ["tablet-H", "tablet-V", "phone-H"] as const) {
    await open(`/plant/${ids.Monstera}/year`, is)
    const where = () => page.locator("section").evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().left))), before = await where()
    await page.waitForTimeout(600)
    for (const name of ["Potata oggi", "Pulite oggi"]) { await page.getByRole("button", { name }).click(); await page.getByRole("button", { name }).waitFor({ state: "detached" }); expect([is, name, await where()]).toEqual([is, name, before]); await page.waitForTimeout(600) }
    for (const left of [1, 0]) { await page.getByRole("button", { name: "Annulla" }).first().click(); await expect.poll(() => page.getByRole("button", { name: "Annulla" }).count()).toBe(left); await page.waitForTimeout(600) }
    expect([is, await where()]).toEqual([is, before])
  }
})

test("rows that are only to be read stand side by side, under their title", async () => {
  for (const [is, columns] of [["tablet-H", 3], ["tablet-V", 2], ["phone-H", 2]] as const) for (const [path, what] of [["/shopping", "section:first-of-type > .row"], [`/place/${ids.Orto}/sow`, "section:first-of-type > button"], ["/sources", ".facts > *"]] as const) {
    await open(path, is)
    const title = await box("h1"), first = await box(what)
    expect([is, path, (await edges(what)).length, Math.abs(first.x - title.x) < 13, first.y > title.y + title.height]).toEqual([is, path, columns, true, true])
    // over the whole page
    const end = await page.locator(what).evaluateAll((all) => Math.max(...all.map((e) => e.getBoundingClientRect().right)))
    expect([is, path, SIX[is][0] - end <= 24]).toEqual([is, path, true])
  }
})

test("what is asked stands at the right of its title, and is all on the screen", async () => {
  for (const is of ["tablet-H", "tablet-V", "phone-H"] as const) for (const [path, asked] of [["/away", ".fact"], [`/plant/${ids.Potos}/help?see=yellow.fall`, ".half button"], ["/place/new", "[role=radio]"], [`/place/${ids.Balcone}/edit`, "[role=radio]"]] as const) {
    await open(path, is)
    const title = await box("h1"), what = await box(asked)
    expect([is, path, what.x > title.x + title.width, what.y < title.y + 36]).toEqual([is, path, true, true])
  }
  // what is saved with the name is under it
  for (const is of ["tablet-H", "phone-H"] as const) {
    await open(`/place/${ids.Balcone}/edit`, is)
    const name = await box("form label"), save = (await page.getByRole("button", { name: "Salva" }).boundingBox())!
    expect([save.x, save.width]).toEqual([name.x, name.width]); expect(save.y).toBeGreaterThan(name.y); expect(save.y + save.height).toBeLessThan(SIX[is][1])
  }
})

test("the plants that mind the tap water are a column of their own where the screen is on its side", async () => {
  await open("/area", "tablet-H")
  expect(await page.locator("main section").nth(0).locator("h2").textContent()).toBe("Milano")
  const [town, field, mind] = [await box("form"), (await page.locator("form").nth(1).boundingBox())!, await box(".minds .row")]
  expect(field.x).toBeGreaterThan(town.x + town.width); expect(mind.x).toBeGreaterThan(field.x + field.width)
  await size("tablet-V")
  expect((await box(".minds .row")).x).toBe((await page.locator("form").nth(1).boundingBox())!.x)
})

test("a photo and what is asked of it: beside each other where there is room, and the photo as large as it can be", async () => {
  for (const [is, width, height] of [["tablet-H", 554, 640], ["pc-H", 684, 720], ["phone-H", 350, 286], ["tablet-V", 772, 539]] as const) {
    await open(`/plant/${ids.Monstera}/photos`, is); await page.locator(".photo.large img").waitFor()
    const photo = await box(".photo.large"), title = await box("h1"), small = await box(".all button"), beside = is !== "tablet-V"
    expect([is, Math.round(photo.width), Math.round(photo.height)]).toEqual([is, width, height])
    expect([is, title.x > photo.x + photo.width, small.x > photo.x + photo.width]).toEqual([is, beside, beside])
    if (beside) expect(Math.abs(title.y - photo.y)).toBeLessThan(1)
    else expect(small.y).toBeGreaterThan(photo.y + photo.height)
  }
  for (const [is, width] of [["tablet-V", 320], ["pc-V", 320], ["tablet-H", 554], ["phone-H", 386]] as const) {
    await open(`/plant/${ids.Monstera}/edit`, is)
    const photo = await box(".photo.large"), field = await box("label")
    expect([is, photo.width, field.x - photo.x - photo.width, field.width <= 560, field.y < photo.y + photo.height]).toEqual([is, width, 24, true, true])
  }
})

test("then and now stand side by side and whole on the screen, with the three answers", async () => {
  const shots: string[] = [], better = `/plant/${ids.Ficus}/help?better=scale`, began = crypto.randomUUID()
  await tell(page, add("answer", { plant: ids.Ficus, kind: "trouble", at: NOW - 22 * DAY, note: "sticky.scale" }, began))
  for (const at of [NOW - 22 * DAY + 60_000, NOW - 60_000]) {
    const shot = crypto.randomUUID(), { name, mimeType, buffer } = await picture(page, "#a52"), jpeg = { name, mimeType, buffer }; shots.push(shot)
    await tell(page, add("answer", { plant: ids.Ficus, kind: "photo", note: "scale", at }, shot)); expect((await page.request.put(`/api/photo/${shot}`, { multipart: { plant: ids.Ficus!, at: String(at), small: jpeg, full: jpeg } })).ok()).toBe(true)
  }
  await look(page)
  for (const is of Object.keys(SIX) as Format[]) {
    await open(better, is); await page.locator(".shot img").nth(1).waitFor()
    const [then, now] = [await box(".shot:first-child .photo"), await box(".shot:nth-child(2) .photo")], three = await Promise.all((await page.locator(".half button").all()).map(async (b) => (await b.boundingBox())!))
    expect([is, then.y === now.y, then.width === now.width, now.x - then.x - then.width, three.length]).toEqual([is, true, true, 12, 3])
    expect([is, Math.max(...[then, now, ...three].map((b) => b.y + b.height)) <= SIX[is][1]]).toEqual([is, true])
    // beside the photos on its side, and in one line under them on a large screen upright
    expect([is, three[0]!.x > now.x + now.width, three.every((b) => b.y === three[0]!.y)]).toEqual([is, is.endsWith("-H"), is === "tablet-V" || is === "pc-V"])
  }
  await tell(page, ...[began, ...shots].map((id) => ({ table: "answer", id, set: { undone: 1 } })))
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
