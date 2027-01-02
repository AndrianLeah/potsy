// Reads every screen of the real app, with an example home in it, for screens.py to draw: node design/mockup/app.ts OUT_DIR (the app is built first: npx vite build).
import { mkdirSync, writeFileSync } from "node:fs"
import type { Page } from "playwright-core"
import { clock, isoDay } from "../../shared/day.ts"
import { ICONS } from "../../src/parts/icons.ts"
import { drawings } from "../../src/parts/drawings.ts"
import { add, copies, look, openHouse, picture, sent, tell, tellIn, town } from "../../tests/app/house.ts"
import { FACE, PERSON, photo } from "./person.ts"
import { read, tokens } from "./read.ts"

const out = process.argv[2]!, DAY = 86_400_000, only = process.argv[3]
mkdirSync(`${out}/app`, { recursive: true })
const year = new Date().getUTCFullYear(), june = (y: number) => Date.UTC(y, 5, 10, 7, 12), NOW = june(year) < Date.now() ? june(year) : june(year - 1)
const id = () => crypto.randomUUID()
interface Screen { name: string; w: number; h: number; tree: unknown; /** A warning that fills the screen: the picture of its weather, without the words. */ weather?: string }
interface Row { title: string; dark: boolean; en: boolean; screens: Screen[] }
const boards: { page: string; rows: Row[] }[] = []

const place = { sud: id(), nord: id(), sala: id(), bagno: id(), orto: id() }
type Is = [name: string, en: string, place: keyof typeof place, set: object, waters: number, every: number]
const PLANTS: Is[] = [
  ["Basilico", "Basil", "sud", { species: "Ocimum basilicum", type: "herb", pot: "medium" }, 3, 3], ["Rosmarino", "Rosemary", "sud", { species: "Salvia rosmarinus", type: "mediterranean", pot: "large" }, 2, 11], ["Salvia", "Sage", "sud", { species: "Salvia officinalis", type: "mediterranean", pot: "medium" }, 1, 11], ["Timo", "Thyme", "sud", { species: "Thymus vulgaris", type: "mediterranean", pot: "small" }, 7, 8],
  ["Menta", "Mint", "nord", { species: "Mentha spicata", type: "herb", pot: "medium" }, 2, 3], ["Prezzemolo", "Parsley", "nord", { species: "Petroselinum crispum", type: "herb", pot: "medium" }, 1, 5],
  ["Monstera", "Monstera", "sala", { species: "Monstera deliciosa", type: "climber", pot: "large" }, 6, 9], ["Potos", "Pothos", "sala", { species: "Epipremnum aureum", type: "climber", pot: "medium" }, 2, 11], ["Ficus", "Fiddle-leaf fig", "sala", { species: "Ficus lyrata", type: "tropical", pot: "large" }, 2, 11], ["Orchidea", "Orchid", "sala", { species: "Phalaenopsis", type: "orchid", pot: "small" }, 1, 10], ["Sansevieria", "Snake plant", "sala", { species: "Dracaena trifasciata", type: "succulent", pot: "medium" }, 4, 26], ["Falangio", "Spider plant", "sala", { species: "Chlorophytum comosum", type: "tropical", pot: "small" }, 2, 11],
  ["Calatea", "Calathea", "bagno", { species: "Goeppertia makoyana", type: "tropical", pot: "medium" }, 1, 9],
  ["Pomodori", "Tomatoes", "orto", { species: "Solanum lycopersicum", type: "fruitveg", pot: "ground", amount: "6" }, 1, 4], ["Insalata", "Lettuce", "orto", { type: "leafveg", pot: "ground", amount: "12" }, 0.6, 4],
]
const ids: Record<string, string> = {}, /** Of all the homes. */ named: Record<string, string> = {}
/** The example home: a balcony to the south and one to the north, two rooms and a vegetable garden; watered for months, with photos. */
async function furnish(page: Page, now: number): Promise<void> {
  const all: object[] = [], shots: { id: string; plant: string; at: number }[] = [], ago = (days: number) => now - Math.round(days * DAY)
  await town(page); await page.request.put("/api/water", { data: { hardness: 32 } })
  all.push(add("place", { name: "Balcone sud", kind: "balcony", faces: "S", rain: 0, position: 1 }, place.sud), add("place", { name: "Balcone nord", kind: "balcony", faces: "N", rain: 2, position: 2 }, place.nord), add("place", { name: "Sala", kind: "room", faces: "E", position: 3 }, place.sala), add("place", { name: "Bagno", kind: "room", faces: "N", position: 4 }, place.bagno), add("place", { name: "Orto", kind: "garden", sun: 8, rain: 1, soil: "loam", position: 5 }, place.orto))
  for (const [name, , at, set, last, every] of PLANTS) {
    const plant = (ids[name] = id()); named[plant] = name; const photos = name === "Monstera" ? [160, 120, 75, 40, 8] : at === "orto" ? [] : [name === "Timo" ? 45 : 6]
    all.push(add("plant", { name, place: place[at], ...set }, plant), ...Array.from({ length: 14 }, (_, i) => add("answer", { plant, kind: "watered", at: ago(last + i * every) - i * 7_000_000 })))
    for (const days of photos) { const photo = id(); shots.push({ id: photo, plant, at: ago(days) }); all.push(add("answer", { plant, kind: "photo", at: ago(days) }, photo)); if (days === photos.at(-1)) all.push({ table: "plant", id: plant, set: { photo } }) }
  }
  const say = (name: string, kind: string, days: number, note?: string) => all.push(add("answer", { plant: ids[name], kind, at: ago(days), ...(note && { note }) }))
  say("Basilico", "moist", 1); say("Monstera", "repotted", 420, "medium.large"); say("Orchidea", "repotted", 60); say("Pomodori", "planted", 24); say("Insalata", "sown", 50); say("Insalata", "planted", 30)
  for (const name of ["Basilico", "Menta", "Prezzemolo", "Timo", "Salvia"]) say(name, "fed", 9)
  for (let i = 0; i < all.length; i += 90) await tell(page, ...all.slice(i, i + 90))
  const file = await picture(page), part = { name: "p.jpg", mimeType: "image/jpeg", buffer: file.buffer }
  for (const s of shots) { const r = await page.request.put(`/api/photo/${s.id}`, { multipart: { plant: s.plant, at: String(s.at), small: part, full: part } }); if (!r.ok()) throw new Error(await r.text()) }
}

/** The same home, as a family that speaks English would have named it. */
const inEnglish = (page: Page) => tell(page, ...Object.entries({ sud: "South balcony", nord: "North balcony", sala: "Living room", bagno: "Bathroom", orto: "Vegetable garden" }).map(([k, name]) => ({ table: "place", id: place[k as keyof typeof place], set: { name } })), ...PLANTS.map(([it, name]) => ({ table: "plant", id: ids[it], set: { name } })))

const SIZES = { phone: { width: 390, height: 844 }, side: { width: 844, height: 390 }, tablet: { width: 820, height: 1180 }, lying: { width: 1180, height: 820 }, computer: { width: 1440, height: 900 }, tall: { width: 1080, height: 1920 } }
type Size = keyof typeof SIZES
let weathers = 0
/** One phone, tablet or computer with the app open on it, and what is on its screen, as `read` tells it. */
class Device {
  screens: Screen[] = []
  page: Page; size: Size
  constructor(page: Page, size: Size) { this.page = page; this.size = size }
  async open(path: string): Promise<void> { await this.page.goto(path, { timeout: 60_000 }); await this.page.locator("h1, form").first().waitFor(); await this.page.waitForTimeout(500) }
  /** Whole, however long: a sheet stands over one screenful of it. */
  async take(name: string): Promise<void> {
    if (only && !name.includes(only)) return
    const { page, size } = this, { width, height } = SIZES[size], sheet = await page.locator("dialog[open]").count()
    await page.evaluate(() => { scrollTo(0, 0); (document.activeElement as HTMLElement | null)?.blur() })
    const long = sheet || size === "side" ? height : Math.max(height, await page.evaluate(() => document.documentElement.scrollHeight))
    if (long !== height) { await page.setViewportSize({ width, height: long }); await page.waitForTimeout(150) }
    await page.waitForTimeout(250)
    const tree = await page.evaluate(read, Object.fromEntries(Object.entries(ICONS).map(([k, shape]) => [shape[0]![1], k])))
    const h = Math.max(long, sheet ? 0 : await page.evaluate(() => document.documentElement.scrollHeight))
    this.screens.push({ name, w: width, h, tree })
    if (await page.locator("dialog.storm").count()) {
      // its words and photos are components of the mockup: the picture is what is behind them
      const weather = `${out}/app/weather-${weathers++}.jpg`, words = (is: string) => page.evaluate((is) => { document.querySelectorAll<HTMLElement>(".storm .say > :not(.pot)").forEach((e) => { e.style.visibility = is }) }, is)
      await words("hidden")
      await page.screenshot({ path: weather, type: "jpeg", quality: 82 }); await words(""); this.screens.at(-1)!.weather = weather
    }
    await page.screenshot({ path: `${out}/app/${boards.length}-${name.replace(/\W+/g, "-")}.png`, fullPage: !sheet, timeout: 60_000 })
    if (long !== height) await page.setViewportSize({ width, height })
  }
  async go(path: string, name: string): Promise<void> { await this.open(path); await this.take(name) }
  /** A sheet that this opens, and closed again. */
  async sheet(name: string, tap: string, nth = 0): Promise<void> { await this.page.locator(tap).nth(nth).click(); await this.page.locator("dialog[open]").first().waitFor(); await this.page.waitForTimeout(350); await this.take(name); await this.page.locator("dialog[open] header button").first().click(); await this.page.waitForTimeout(100) }
  /** Names from the photos: one found, one the app is unsure of, one it does not know. */
  async names(): Promise<void> {
    const { page } = this, answers = [{ guesses: [{ species: "Pelargonium peltatum", score: 0.9 }] }, { guesses: [{ species: "Hoya kerrii", score: 0.4 }, { species: "Hoya carnosa", score: 0.3 }] }, { guesses: [] }]
    await page.route("**/api/recognise", (r) => r.fulfill({ json: answers.shift() ?? { guesses: [] } }))
    await this.open("/add"); await page.locator("input[type=file]").first().setInputFiles(await picture(page)); await page.waitForURL("**/add/names")
    for (const colour of ["#a33", "#33a"]) { await page.waitForTimeout(700); await page.locator("input[type=file]").first().setInputFiles(await picture(page, colour)) }
    await page.waitForTimeout(1200); await this.take("What they are"); await this.go("/add/where", "Where they are")
  }
  /** The last row of a device, which is put away: those that stay open make all the others slow. */
  async last(title: string, how: { dark?: boolean; en?: boolean } = {}): Promise<Row> { await this.page.context().close(); return this.row(title, how) }
  row(title: string, how: { dark?: boolean; en?: boolean } = {}): Row { return { title, dark: false, en: false, ...how, screens: this.screens.splice(0) } }
}

const house = await openHouse()
const elena = (await house.person("Elena", { kind: "iphone" })).page
/** Someone who is not in yet: the invitation, how to keep the app on the phone, and the way in for who is already of the family. */
async function outside(): Promise<Row> {
  const { page } = await house.device("iphone", { viewport: SIZES.phone, deviceScaleFactor: 2 }), it = new Device(page, "phone")
  await it.open(new URL(((await (await elena.request.post("/api/invite", { data: { name: "Bruno", role: "adult" } })).json()) as { link: string }).link).pathname); await it.take("Invitation")
  await page.getByRole("button").first().click(); await page.waitForURL("**/install"); await page.waitForTimeout(500); await it.take("Keep it on the phone")
  const { page: door } = await house.device("iphone", { viewport: SIZES.phone, deviceScaleFactor: 2 }), other = new Device(door, "phone")
  await other.open("/"); await other.take("Sign in")
  it.screens.push(...other.screens); return it.row("The first day")
}
async function device(size: Size, dark = false, en = false, who = "Elena"): Promise<Device> {
  const { page } = await house.person(who, { kind: size === "computer" || size === "tall" ? "computer" : "android", more: { viewport: SIZES[size], deviceScaleFactor: 2, ...(dark && { colorScheme: "dark" as const }) } })
  await page.context().grantPermissions(["notifications"])
  // reminders are on, as on a real phone: a browser without a window cannot have them
  await page.addInitScript((en) => { navigator.canShare = () => true; localStorage.setItem("reminders", "2"); PushManager.prototype.subscribe = () => new Promise(() => {}); if (en) localStorage.setItem("lang", "en") }, en)
  await page.clock.setSystemTime(NOW); await look(page); await copies(page, { copied: NOW - 5 * 3_600_000, photos: 12 })
  return new Device(page, size)
}
const first = await outside(), empty = await device("phone")
await empty.go("/", "Today, no plants"); await empty.go("/home", "Home, no places")
first.screens.push(...empty.screens)
await (await house.person("Paolo", { role: "young" })).page.request.put("/api/picture", { data: { picture: "frog" } })
await furnish(elena, NOW)
const p = (name: string, more = "") => `/plant/${ids[name]}${more}`

/** Elena's own picture, from the letter to a photo, which is there on all the screens after it. */
async function choosing(size: Size, dark = false): Promise<Device> {
  const it = await device(size, dark), { page } = it, whole = size === "phone" && !dark
  await it.open("/family"); await page.locator("a.open", { hasText: "Elena" }).click(); await page.waitForTimeout(600); if (whole) await it.take("Your page")
  const change = page.getByRole("button", { name: "Cambia immagine" })
  if (whole) { await change.click(); await page.waitForTimeout(500); await it.take("Your picture"); await page.getByRole("button", { name: "Rana" }).click(); await page.locator("dialog").waitFor({ state: "detached" }) }
  await change.click(); await page.waitForTimeout(500); await it.take(whole ? "Your picture, a drawing" : "Your picture")
  await page.locator("dialog input[type=file]:not([capture])").setInputFiles(await photo(page)); await page.getByRole("slider").waitFor(); await page.waitForTimeout(400); if (whole) await it.take("A photo, as it opens")
  await page.getByRole("slider").fill(String(300 / FACE.side))
  const { x, y, width } = (await page.locator(".hole").boundingBox())!, down = ((200 - FACE.y) / FACE.side) * width
  await page.mouse.move(x + 100, y + 100); await page.mouse.down(); await page.mouse.move(x + 100, y + 100 + down); await page.mouse.up(); await it.take("Moved and enlarged")
  if (whole) { await page.getByRole("button", { name: "Usa questa foto" }).click(); await change.waitFor(); await page.waitForTimeout(500); await it.take("Your page, with the photo") }
  return it
}
const mine = [await (await choosing("phone")).last("Your picture"), await (await choosing("side")).last("On its side"), await (await choosing("computer")).last("Computer"), await (await choosing("phone", true)).last("Dark", { dark: true })]

const phone = await device("phone"), values = await phone.page.evaluate(tokens), rows = []
await phone.go("/", "Today")
await phone.go(`/today/${ids.Basilico}`, "Plant"); await phone.go(p("Monstera"), "Plant, to repot"); await phone.go(p("Pomodori"), "Plant in the garden")
await phone.go(p("Monstera", "/year"), "Through the year"); await phone.go(p("Monstera", "/photos"), "How it has grown"); rows.push(phone.row("Today and a plant"))
/** What is wrong, from the signs to the cure, which is then taken back: no other screen speaks of it. */
async function wrong(it: Device): Promise<void> {
  const { page } = it, next = async (name: RegExp) => { await page.getByRole("button", { name }).first().click(); await page.waitForTimeout(700) }
  await it.go(p("Potos", "/help?on=yellow.fall.gnats"), "Something wrong, what one sees"); await it.go(p("Potos", "/help?see=yellow.fall"), "A question")
  await it.go(p("Potos", "/help?see=yellow.fall.gnats&said=wetsoil.firm"), "What it can be"); await it.go(p("Potos", "/help?see=gnats&not=gnats"), "It does not know"); await it.go(p("Pomodori", "/help?see=curl&said=old.moistsoil"), "Nothing wrong")
  await it.open(p("Potos", "/help?see=webs&said=crawl")); await next(/^Comincia la cura/); await it.take("The cure")
  const shoot = async (name: RegExp, colour: string) => { const camera = page.waitForEvent("filechooser"); await page.getByRole("button", { name }).first().click(); await (await camera).setFiles(await picture(page, colour)); await page.waitForTimeout(900) }
  await shoot(/^Scatta/, "#a52"); await it.take("The cure, photographed"); await page.clock.setSystemTime(NOW + 42 * DAY); await it.open(p("Potos", "/help?better=mites")); await it.take("Is it better, then"); await shoot(/^Scatta/, "#3a3"); await it.take("Is it better, then and now"); await page.clock.setSystemTime(NOW); await it.open(p("Potos", "/help?cure=mites")); await next(/^Non era questo/)
}
await wrong(phone); rows.push(phone.row("Something wrong"))
await phone.go("/plants", "Plants"); await phone.go("/add", "Add")
await phone.go("/home", "Home"); await phone.go("/month", "This month"); await phone.go("/shopping", "What to buy"); await phone.go(`/place/${place.sud}`, "Place"); await phone.go(`/place/${place.orto}`, "Vegetable garden"); await phone.go(`/place/${place.orto}/sow`, "Sow")
rows.push(phone.row("Plants and home"))
await phone.names()
await phone.go("/area", "Area and water"); await phone.go("/away", "Away"); await phone.go("/family", "Family"); await phone.page.locator("a.open", { hasText: "Bruno" }).click(); await phone.page.waitForTimeout(600); await phone.take("A person"); await phone.go("/settings", "Settings"); await phone.go("/sources", "Sources"); await phone.go(p("Basilico", "/edit"), "Edit a plant"); await phone.go(`/place/${place.sud}/edit`, "Edit a place")
rows.push(await phone.last("New plants and settings")); rows.push(first)
boards.push({ page: "Phone", rows })

// what opens over a screen, and what is not there every day
const over = await device("phone"), more = []
await over.open(p("Calatea"))
await over.sheet("Better spot", ".care .fact"); await over.sheet("Where in the room", ".care .fact", 1); await over.sheet("Where the data comes from", ".care > button")
await over.open(`/place/${place.sud}`); await over.sheet("Sun, summer and winter", ".fact", 1); await over.sheet("Rain", ".fact", 3)
await over.open(p("Monstera", "/year")); await over.sheet("Is the pot large enough", "section header button")
await over.open(p("Orchidea")); await over.sheet("Water", ".rows > .row >> nth=0"); await over.sheet("Feed", ".rows > .row >> nth=1")
await over.open(`/today/${ids.Basilico}`); await over.sheet("Why today", ".soil .when button")
await over.open(p("Monstera", "/photos")); await over.sheet("Remove a photo", ".bad")
await over.open(p("Basilico", "/edit")); await over.sheet("Which plant is it", "form .facts button, form button.fact")
more.push(over.row("Sheets"))
await over.open("/"); await over.page.getByRole("button", { name: "Annaffiata, Basilico", exact: true }).click(); await over.page.waitForTimeout(1200); await over.take("Today, just watered"); await sent(over.page)
await over.page.context().setOffline(true); await over.page.evaluate(() => dispatchEvent(new Event("offline"))); await over.page.waitForTimeout(500); await over.take("Today, no network"); await over.page.context().setOffline(false)
more.push(await over.last("States"))
boards.push({ page: "Sheets and states", rows: more })

// Carla has two families, and is asked into a third: Elena has one, and her screens never speak of families
const both = await device("phone", false, false, "Carla"), { page: his } = both, asks = async (path: string, data: object) => (await (await his.request.post(path, { data })).json()) as { id: string; link: string }
const nonni = (await asks("/api/family", { name: "Nonni", first: "Casa nostra" })).id, theirs = await house.device("android"), DUE = { Aloe: ["succulent", 16], Geranio: ["mediterranean", 5], Felce: ["fern", 1], Limone: ["tree", 2] } as const
for (const [name, [type, last]] of Object.entries(DUE)) { const plant = id(); await tellIn(his, nonni, add("plant", { name, type, pot: "medium" }, plant), ...[0, 1, 2].map((i) => add("answer", { plant, kind: "watered", at: NOW - (last + i * 7) * DAY }))) }
await theirs.page.request.post("/api/join", { data: { invite: (await asks("/api/invite", { name: "Marta", role: "adult" })).link.split("/").at(-1), name: "Marta", device: "Android", lang: "it" } })
const suoceri = ((await (await theirs.page.request.post("/api/family", { data: { name: "Suoceri", first: "Casa nostra" } })).json()) as { id: string }).id
const asked = ((await (await theirs.page.request.post("/api/invite", { data: { name: "Carla", role: "adult" }, headers: { "x-home": suoceri } })).json()) as { link: string }).link
/** The server lives in the present, these screens in June. */
const inJune = (page: Page) => Promise.all([page.route("**/api/due", (r) => r.fulfill({ json: { due: 2 } })), page.route("**/api/me", async (r) => { const got = await r.fetch(), me = (await got.json()) as { families?: { removed: number }[] }; await r.fulfill({ response: got, json: { ...me, ...(me.families && { families: me.families.map((f) => ({ ...f, removed: f.removed && NOW - DAY })) }) } }) })])
await inJune(his)
await both.open("/"); await both.sheet("Your families", "button[aria-haspopup=dialog]"); await both.go(`/?family=${nonni}`, "Today, another family")
await both.go("/family", "Family with a name"); await both.go("/family/edit", "Its name"); await both.sheet("Leave a family", ".bad"); await both.sheet("Delete a family", ".bad", 1); await both.go("/family/new", "One more family")
await both.go(new URL(asked).pathname, "Invitation, already in Potsy"); await both.go("/settings", "Settings of a family")
const far = [both.row("More than one family")]
for (const size of ["side", "computer"] as const) { const it = await device(size, false, false, "Carla"); await inJune(it.page); await it.go(`/?family=${nonni}`, "Today, another family"); await it.sheet("Your families", size === "computer" ? "button.bar" : "button[aria-haspopup=dialog]"); far.push(await it.last(size === "side" ? "On its side" : "Computer")) }
await his.request.delete("/api/family", { headers: { "x-home": nonni } }); await both.open("/?family=home"); await both.go("/family", "A family in the bin")
await his.route("**/api/me", async (r) => { const me = (await (await r.fetch()).json()) as { families: object[] }; await r.fulfill({ json: { ...me, home: null, role: null, families: me.families.map((f) => ({ ...f, removed: NOW - DAY })) } }) })
await both.go("/", "No family open"); far.push(await both.last("The bin"))
boards.push({ page: "More than one family", rows: far }, { page: "The picture of a person", rows: mine })

const night = await device("phone", true)
for (const [path, name] of [["/", "Today"], [p("Monstera"), "Plant"], ["/plants", "Plants"], ["/home", "Home"], ["/month", "This month"], ["/shopping", "What to buy"], [p("Monstera", "/year"), "Through the year"], [p("Monstera", "/photos"), "How it has grown"], [p("Potos", "/help?see=yellow.fall.gnats&said=wetsoil.firm"), "What it can be"], ["/settings", "Settings"]] as const) await night.go(path, name)
boards.push({ page: "Phone, dark", rows: [await night.last("Dark", { dark: true })] })

const wide = []
for (const dark of [false, true]) {
  const side = await device("side", dark)
  for (const [path, name] of [["/", "Today"], [p("Monstera"), "Plant"], ["/month", "This month"], ["/shopping", "What to buy"]] as const) await side.go(path, name)
  wide.push(await side.last(dark ? "A phone on its side, dark" : "A phone on its side", { dark }))
  const computer = await device("computer", dark)
  for (const [path, name] of [["/", "Today"], ["/plants", "Plants"], [p("Monstera"), "Plant"], ["/home", "Home"], [`/place/${place.sala}`, "Place"], ["/month", "This month"], ["/settings", "Settings"]].slice(0, dark ? 4 : 7) as [string, string][]) await computer.go(path, name)
  if (!dark) await computer.go(p("Potos", "/help?see=yellow.fall.gnats&said=wetsoil.firm"), "What it can be")
  wide.push(await computer.last(dark ? "Computer, dark" : "Computer", { dark }))
  if (dark) continue
  for (const [size, title] of [["tablet", "Tablet"], ["lying", "A tablet on its side"], ["tall", "A computer held upright"]] as const) {
    const it = await device(size)
    for (const [path, name] of [["/", "Today"], ["/plants", "Plants"], [p("Monstera"), "Plant"], ["/home", "Home"], [`/place/${place.sala}`, "Place"], ["/month", "This month"], ["/add", "Add"], ["/family", "Family"], ["/area", "Area and water"], ["/settings", "Settings"]].slice(0, size === "lying" ? 10 : 4) as [string, string][]) await it.go(path, name)
    wide.push(await it.last(title))
  }
}
boards.push({ page: "Wide", rows: wide })

await inEnglish(elena)
const english = await device("phone", false, true)
for (const [path, name] of [["/", "Today"], [p("Monstera"), "Plant"], [p("Monstera", "/year"), "Through the year"], [p("Potos", "/help"), "Something wrong"], ["/plants", "Plants"], ["/home", "Home"], ["/month", "This month"], ["/shopping", "What to buy"], ["/settings", "Settings"]] as const) await english.go(path, name)
boards.push({ page: "Phone, English", rows: [await english.last("English", { en: true })] })

await house.close()

// the warnings that fill the screen, in a home of its own that lives today: the hours of the weather begin from now
const cold = await openHouse(), H = 3_600_000, rome = clock("Europe/Rome"), eight = rome.start(rome.day(Date.now())) + 8 * H
await furnish((await cold.person("Elena", { kind: "iphone" })).page, eight)
type Sky = { hours?: (at: number) => object; sky?: object; away?: true }
const from8 = (is: object) => (at: number) => (at >= eight ? is : {})
const SKIES: [name: string, is: Sky][] = [["It freezes", { hours: from8({ t: -4 }) }], ["A cold night", { hours: from8({ t: 6 }) }], ["Hail", { hours: from8({ code: 96 }) }], ["Strong wind", { hours: from8({ gust: 70 }) }], ["Great heat", { sky: { tmax: 36 } }], ["The day before leaving", { away: true }]]
const storms: Row[] = []
for (const [size, title] of [["phone", "Warnings that fill the screen"], ["side", "On its side"], ["tablet", "Tablet"], ["lying", "A tablet on its side"], ["computer", "Computer"], ["tall", "A computer held upright"]] as const) {
  const { page } = await cold.person("Elena", { kind: size === "computer" || size === "tall" ? "computer" : "android", more: { viewport: SIZES[size], deviceScaleFactor: 1, reducedMotion: "reduce" } }), it = new Device(page, size)
  await page.removeLocatorHandler(page.locator("dialog.storm")); await page.clock.setSystemTime(eight + H)
  for (const [name, is] of SKIES.slice(0, size === "phone" ? 6 : 1)) {
    delete cold.hours; cold.hours = (is.hours ?? (() => ({}))) as NonNullable<typeof cold.hours>; cold.sky[0] = cold.sky[1] = is.sky ?? {}; await town(page)
    await tell(page, { table: "home", id: "home", set: { away_from: is.away ? isoDay(rome.day(eight) + 1) : null, away_to: is.away ? isoDay(rome.day(eight) + 9) : null } })
    await page.evaluate(() => localStorage.removeItem("shown")).catch(() => {}); await it.open("/"); await look(page); await page.locator("dialog.storm").waitFor(); await it.take(name)
    if (name === "It freezes") { await page.locator("dialog.storm .ok").click(); await page.locator("dialog.storm").waitFor({ state: "detached" }); await it.take("After Ok") }
  }
  storms.push(await it.last(title))
}
boards.push({ page: "Warnings", rows: storms })
await cold.close()

writeFileSync(`${out}/app.json`, JSON.stringify({ ...values, icons: ICONS, drawings, person: PERSON, face: FACE, names: named, english: Object.fromEntries(PLANTS.map(([it, en]) => [en, it])), boards }))
console.log(boards.map((b) => `${b.page}: ${b.rows.map((r) => r.screens.length).join(" + ")}`).join("\n"))
