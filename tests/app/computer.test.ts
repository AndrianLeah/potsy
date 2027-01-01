// On a computer and on a tablet, either way up: the menu is a bar at the top, and plants are a grid of photos. How each page uses the six formats is in six.test.ts.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type House, openHouse, picture, tab, tell } from "./house.ts"

/** Each with how many photos stand in a line, and how many rows of an icon. */
const SIZES = [["a computer", 1440, 900, 6, 3], ["a tablet on its side", 1180, 820, 5, 3], ["a tablet upright", 820, 1180, 3, 2]] as const
let house: House, page: Page, errors: string[]
const basil = crypto.randomUUID(), mint = crypto.randomUUID(), fern = crypto.randomUUID(), balcony = crypto.randomUUID(), room = crypto.randomUUID(), garden = crypto.randomUUID(), shot = crypto.randomUUID()
const NAMES = Array.from({ length: 6 }, (_, i) => `Pianta ${i + 1}`)
beforeAll(async () => {
  house = await openHouse();
  ({ page, errors } = await house.person("Elena", { kind: "computer" }))
  await tell(page, add("place", { name: "Balcone", kind: "balcony", position: 1 }, balcony), add("place", { name: "Bagno", kind: "room", position: 2 }, room), add("place", { name: "Orto", kind: "garden", position: 3 }, garden),
    add("plant", { name: "Basilico", type: "herb", place: balcony, pot: "small" }, basil), add("plant", { name: "Menta", type: "herb", place: balcony, pot: "small" }, mint), add("plant", { name: "Felce", type: "tropical", place: room, pot: "small" }, fern),
    ...NAMES.map((name) => add("plant", { name, type: "herb", pot: "small" })))
  // two weeks after the first thing noted it is time to look for insects
  await tell(page, add("answer", { plant: fern, kind: "watered", at: Date.now() - 20 * 86_400_000 }))
  const { name, mimeType, buffer } = await picture(page)
  expect((await page.request.put(`/api/photo/${shot}`, { multipart: { plant: basil, at: String(Date.now()), small: { name, mimeType, buffer }, full: { name, mimeType, buffer } } })).ok()).toBe(true)
  await tell(page, { table: "plant", id: basil, set: { photo: shot } })
}, 60_000)
afterAll(async () => { await house?.close() })

const path = () => new URL(page.url()).pathname
const title = (name: string) => page.getByRole("heading", { name, level: 1, exact: true })
const group = (name: string) => page.locator("section", { has: page.getByRole("heading", { name, level: 2, exact: true }) })
const row = (name: string) => page.locator(".row", { has: page.getByText(name, { exact: true }) })
const boxOf = async (what: ReturnType<Page["locator"]>) => (await what.first().boundingBox())!
const box = (selector: string) => boxOf(page.locator(selector))
/** How many of these stand on the first line. */
const inLine = (what: ReturnType<Page["locator"]>) => what.evaluateAll((all) => all.filter((e) => Math.abs(e.getBoundingClientRect().top - all[0]!.getBoundingClientRect().top) < 1).length)
/** The same on each of the three. */
async function each(what: (width: number, height: number, photos: number, rows: number) => Promise<void>): Promise<void> {
  for (const [name, width, height, photos, rows] of SIZES) {
    await page.setViewportSize({ width, height })
    await what(width, height, photos, rows).catch((e: Error) => { e.message = `on ${name}: ${e.message}`; throw e })
  }
}

test("the menu is a bar at the top, as wide as the page under it, and stays on every screen", async () => {
  await each(async (width) => {
    await page.goto("/plants"); await page.locator(".row").first().waitFor()
    const full = Math.min(1440, width - 48), left = (width - full) / 2
    expect(await box("nav")).toMatchObject({ x: 0, y: 0, width, height: 64 })
    const [first, last, today, home] = [await box("nav b"), await boxOf(tab(page, "Aggiungi")), await boxOf(tab(page, "Oggi")), await boxOf(tab(page, "Casa"))]
    expect(first.x).toBeGreaterThanOrEqual(left)
    expect(first.x).toBeLessThan(left + 60)
    expect(last.x + last.width).toBeCloseTo(left + full, 0)
    for (const one of [last, today, home]) expect(one).toMatchObject({ y: 10, height: 44 })
    expect(today.x).toBeLessThan(home.x)
    expect(home.x + home.width).toBeLessThan(last.x)
    expect(await box("main .page")).toMatchObject({ x: left, y: 88, width: full })
    // who is on the app's icon, without its square; the tall pot is only for Today, where it grows
    expect(await box("nav b .mascot")).toMatchObject({ width: 32, height: 32 })
    expect(await page.locator("nav b img").count()).toBe(0)
    expect(await page.locator("nav b .pot").count()).toBe(0)
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => page.locator("nav b").count()).toBe(0)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/plant/${basil}/edit`); await page.locator("form").waitFor()
  expect(await tab(page, "Piante").getAttribute("aria-current")).toBe("page")
})

test("Today: the plants of a place under its name, places side by side, and both answers under each photo", async () => {
  await each(async (width, height, photos) => {
    await page.goto("/"); await row("Basilico").waitFor()
    const [name, first, second, other] = [await boxOf(group("Balcone").locator("h2")), await boxOf(row("Basilico")), await boxOf(row("Menta")), await boxOf(row("Felce"))]
    expect(name.x).toBeCloseTo(first.x, 0)
    expect(name.y + name.height).toBeLessThanOrEqual(first.y)
    // two plants of the balcony and the one of the bathroom: one line of photos
    expect([second.y, other.y]).toEqual([first.y, first.y])
    expect(second.x - first.x - first.width).toBeCloseTo(16, 0)
    expect(other.x - second.x - second.width).toBeCloseTo(16, 0)
    expect(await inLine(row("Pianta 1").locator("xpath=..").locator(".row"))).toBe(width > height ? photos - 1 : photos)
    const photo = await boxOf(row("Basilico").locator(".photo")), answers = row("Basilico").getByRole("button")
    expect(photo.width).toBeCloseTo(first.width, 0)
    expect(photo.width / photo.height).toBeCloseTo(4 / 3, 1)
    const [moist, watered] = [await boxOf(answers.first()), await boxOf(answers.last())]
    expect([moist.height, watered.height]).toEqual([44, 44])
    expect(moist.y).toBe(watered.y)
    expect(moist.y).toBeGreaterThan(photo.y + photo.height)
    expect(moist.x).toBeCloseTo(first.x, 0)
    expect(watered.x + watered.width).toBeCloseTo(first.x + first.width, 0)
  })
})

test("Today: an answer takes the place of the two buttons, and the photos do not move", async () => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/"); await row("Basilico").waitFor()
  const before = await boxOf(row("Menta"))
  await row("Basilico").getByRole("button", { name: "Annaffiata" }).click()
  await row("Basilico").getByRole("button", { name: "Annulla" }).waitFor()
  expect(await boxOf(row("Menta"))).toEqual(before)
  await page.waitForTimeout(600)
  await row("Basilico").getByRole("button", { name: "Annulla" }).click()
  await row("Basilico").getByRole("button", { name: "Annaffiata" }).waitFor()
})

test("Today: what there is to do stands beside the plants where the screen is on its side, above them where it is upright", async () => {
  await each(async (width, height) => {
    await page.goto("/"); await row("Guarda sotto le foglie").waitFor()
    const job = await boxOf(row("Guarda sotto le foglie")), words = await boxOf(row("Guarda sotto le foglie").locator(".words")), act = await boxOf(row("Guarda sotto le foglie").locator(".act")), plants = await boxOf(group("Balcone"))
    if (width > height) {
      expect([job.width, plants.x - job.x - job.width]).toEqual([296, 24])
      expect(plants.y).toBeLessThan(100)
      // what can be done is below the words, at their left edge
      expect(act.x).toBeCloseTo(words.x, 0)
      expect(act.y + act.height / 2).toBeGreaterThanOrEqual(words.y + words.height)
    } else {
      expect(plants.y).toBeGreaterThan(job.y + job.height)
      expect(act.x - words.x - words.width).toBeCloseTo(12, 0)
    }
  })
})

test("a plant: its photo, its name, the answers and the soil are all seen without scrolling, the rest is beside them or below", async () => {
  for (const [name, less] of [["Basilico", 0], ["Menta", 56]] as const) await each(async (width, height) => {
    await page.goto("/"); await row(name).getByRole("link").click(); await title(name).waitFor(); await page.locator(".soil").waitFor()
    // without a photo there is a link to add one, which takes its room from it
    const [wide, high] = width < height ? [360, 336] : width < 1360 ? [440, 300 - less] : [520, 360 - less]
    // once the photo has grown into its place
    await expect.poll(async () => { const { width, height } = await box(".photo.large"); return [width, height] }).toEqual([wide, high])
    const photo = await box(".photo.large"), end = (width + Math.min(1440, width - 48)) / 2, more = row("Come annaffiarla").locator("xpath=..").locator(".row"), [head, answers, soil, rest] = [await box("h1"), await box(".answers"), await box(".soil"), await boxOf(more)]
    expect(soil.y + soil.height).toBeLessThanOrEqual(height)
    expect(await inLine(more)).toBe(2)
    expect(await inLine(page.locator(".care .fact"))).toBeGreaterThan(1)
    if (width > height) {
      for (const at of [answers, soil]) expect([at.x, at.width]).toEqual([photo.x, photo.width])
      expect(head.y).toBeCloseTo(photo.y + photo.height + less + 12, 0)
      expect([rest.x, Math.abs(rest.y - photo.y) < 1]).toEqual([photo.x + photo.width + 24, true])
    } else {
      for (const at of [answers, soil]) expect([at.x, Math.round(at.x + at.width)]).toEqual([photo.x + photo.width + 24, end])
      expect(head.y).toBeCloseTo(photo.y, 0)
      expect(rest.y).toBeGreaterThanOrEqual(Math.max(soil.y + soil.height, photo.y + photo.height))
    }
    await button(page, "Indietro").click(); await title("Oggi").waitFor()
  })
})

test("a place: its name and what is known of it stand on one line, above its plants", async () => {
  await each(async () => {
    await page.goto(`/place/${balcony}`); await title("Balcone").waitFor()
    const name = await box("h1"), fact = await box(".fact"), plants = await boxOf(row("Basilico"))
    expect(Math.abs(fact.y - name.y)).toBeLessThan(12)
    expect(fact.x).toBeGreaterThan(name.x + name.width)
    expect(plants.y).toBeGreaterThan(fact.y + fact.height)
  })
})

test("the plants are one grid of photos, each with its place and its day, and one tap shows those of a place", async () => {
  await each(async (_, __, photos) => {
    await page.goto("/plants"); await page.locator(".row").first().waitFor()
    expect(await page.locator(".row").count()).toBe(9)
    expect(await inLine(page.locator(".row"))).toBe(photos)
    expect(await row("Basilico").locator(".words span").textContent()).toMatch(/^Balcone, /)
    const search = await box("input[type=search]"), top = await box("h1")
    expect(search.y).toBeLessThan(top.y + 60)
    expect(search.x).toBeGreaterThan(top.x + 200)
  })
  const places = page.getByRole("radiogroup").getByRole("radio")
  expect(await places.allTextContents()).toEqual(["Tutte", "Balcone", "Bagno", "Senza posto"])
  await places.getByText("Balcone").or(page.getByRole("radio", { name: "Balcone" })).first().click()
  expect(await page.locator(".row b").allTextContents()).toEqual(["Basilico", "Menta"])
  await page.locator("input[type=search]").fill("bas")
  expect(await page.locator(".row b").allTextContents()).toEqual(["Basilico"])
  // what is sought is found wherever it is
  await page.locator("input[type=search]").fill("felce")
  expect(await page.locator(".row b").allTextContents()).toEqual(["Felce"])
  await page.locator("input[type=search]").fill("")
  await page.getByRole("radio", { name: "Tutte" }).click()
  expect(await page.locator(".row").count()).toBe(9)
})

test("Home: each place with the photos of its plants, and what is for everyone in columns", async () => {
  await each(async (_, __, ___, rows) => {
    await page.goto("/home"); await row("Balcone").waitFor()
    const [one, two, three] = [await boxOf(row("Balcone")), await boxOf(row("Bagno")), await boxOf(row("Orto"))]
    expect([two.y, three.y]).toEqual([one.y, one.y])
    await row("Balcone").locator("img").waitFor()
    // without a photo its plants would be a blank: its own icon is there
    expect(await row("Orto").locator("img").count()).toBe(0)
    expect((await boxOf(row("Orto").locator(".tile"))).height).toBeCloseTo((await boxOf(row("Balcone").locator(".mosaic"))).height, 0)
    const [name, more] = [await boxOf(group("Posti").locator("h2")), await boxOf(group("Posti").getByRole("button", { name: "Nuovo" }))]
    expect(more.x - name.x - name.width).toBeCloseTo(12, 0)
    expect(await inLine(group("Per tutti").locator(".row"))).toBe(rows)
  })
  await row("Balcone").getByRole("link").click(); await title("Balcone").waitFor()
  expect(await inLine(page.locator(".row", { has: page.locator(".photo") }))).toBe(2)
})

test("a page that has no more than a few things to say keeps one column, at the left", async () => {
  await page.goto("/family"); await page.locator("a.open").first().click(); await title("Elena").waitFor()
  await each(async (width) => {
    const { x, width: wide } = await box("main .page")
    expect([x, wide]).toEqual([(width - Math.min(1440, width - 48)) / 2, 560])
  })
})

test("a way in, which has no menu, stands in the middle of the window", async () => {
  const { page: door } = await house.device("computer")
  await door.goto("/"); await door.locator("form button").first().waitFor()
  await each(async (width, height) => {
    await door.setViewportSize({ width, height }); await door.waitForTimeout(100)
    const it = (await door.locator("form").boundingBox())!
    expect([it.x, it.width]).toEqual([(width - 560) / 2, 560])
    expect(Math.abs(it.y + it.height / 2 - height / 2)).toBeLessThan(2)
    expect(await door.evaluate(() => document.documentElement.scrollHeight)).toBe(height)
  })
})

test("a photo as wide as a card is the sharp one, a small one stays small", async () => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const asked: string[] = []
  const heard = (r: { url: () => string }) => { if (r.url().includes("/api/photo/")) asked.push(new URL(r.url()).search) }
  page.on("request", heard)
  await page.evaluate(() => caches.delete("photos"))
  await page.goto("/plants"); await row("Basilico").locator("img").waitFor()
  await expect.poll(() => asked).toContain("")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => caches.delete("photos")); asked.length = 0
  await page.goto("/plants"); await row("Basilico").locator("img").waitFor(); await page.waitForTimeout(200)
  expect(asked).toEqual(["?small"])
  page.off("request", heard)
})

test("photos dropped on the page are named, and more can be dropped beside them", async () => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/add")
  await page.getByText("Trascina qui le foto").waitFor()
  const drop = async (...colours: string[]) => {
    const files = await Promise.all(colours.map((c) => picture(page, c)))
    const data = await page.evaluateHandle((all) => { const d = new DataTransfer(); for (const b of all) d.items.add(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], "p.jpg", { type: "image/jpeg" })); return d }, files.map((f) => f.buffer.toString("base64")))
    await page.dispatchEvent("body", "dragover", { dataTransfer: data })
    return () => page.dispatchEvent("body", "drop", { dataTransfer: data })
  }
  const named = page.locator(".plant:not(.coming)"), let_ = await drop("#3a3", "#a33")
  await page.locator(".drop.over").waitFor()
  await let_()
  await page.waitForURL("**/add/names")
  await expect.poll(() => named.count()).toBe(2)
  await (await drop("#33a"))()
  await expect.poll(() => named.count()).toBe(3)
  await page.locator(".plant input").first().fill("Salvia")
  await tab(page, "Aggiungi").click()
  // where they were left
  await page.getByRole("button", { name: /3 piante/ }).click()
  expect(await page.locator(".plant input").first().inputValue()).toBe("Salvia")
  await button(page, "Avanti").click()
  await page.waitForURL("**/add/where")
  await page.goto("/add/names")
  for (let left = 3; left; left--) { await page.locator(".plant").nth(left - 1).getByRole("button", { name: /^Togli/ }).click() }
  await expect.poll(path).toBe("/add")
})

test("a tablet turned, or a window made narrow, keeps what is being written", async () => {
  for (const [path, what] of [["/place/new", "form input"], ["/area", "form input"], ["/add", "input[type=search]"]] as const) {
    await page.goto(path)
    await page.locator(what).first().fill("Terrazza")
    for (const [width, height] of [[820, 1180], [1180, 820], [390, 844], [844, 390], [1440, 900]] as const) {
      await page.setViewportSize({ width, height })
      expect([path, width, await page.locator(what).first().inputValue()]).toEqual([path, width, "Terrazza"])
    }
  }
})

test("every page opens by its address, on a phone and on a computer", async () => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 832 })
    for (const to of ["/area", "/family", "/settings", "/sources", "/month", "/shopping", "/place/new", `/place/${room}`, `/today/${mint}`, `/today/${mint}/help`]) { await page.goto(to); await page.locator("nav, form").first().waitFor(); expect([width, path()]).toEqual([width, to]) }
  }
  expect(errors).toEqual([])
})

test("without any place yet, the button for the first is no wider than a column", async () => {
  await tell(page, ...[balcony, room, garden].map((id) => ({ table: "place", id, set: { removed: 1 } })))
  await each(async () => {
    await page.goto("/home"); await button(page, "Nuovo posto").waitFor()
    expect((await boxOf(button(page, "Nuovo posto"))).width).toBeLessThanOrEqual(560)
  })
})
