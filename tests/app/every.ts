import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { clock, DAY } from "../../shared/day.ts"
import { ownName } from "../../shared/families.ts"
import { type Ask, nextQuestion, QUESTIONS, type Said, signsFor } from "../../shared/diagnose.ts"
import { tagsOf } from "../../shared/tags.ts"
import { CAUSES, CURES, type Sign } from "../../shared/trouble.ts"
import type { Place, Plant } from "../../shared/types.ts"
import type { Warning } from "../../shared/warnings.ts"
import { words } from "../../src/warned.ts"
import { dates } from "../../src/when.ts"
import type { Words } from "../../src/words/it.ts"
import type { TroubleWords } from "../../src/words/trouble/it.ts"
import { add, copies, cut, type House, look, openHouse, tell, tellIn, town, picture } from "./house.ts"

/** A way to each question about what is wrong, through the signs of one of these plants. */
function questions(plants: { key: string; plant: Partial<Plant>; place: Partial<Place> }[]): { ask: Ask; key: string; query: string }[] {
  const found = new Map<Ask, { ask: Ask; key: string; query: string }>()
  for (const { key, plant, place } of plants) {
    const tags = tagsOf(plant as Plant, place as Place, "Europe/Rome"), known = { tags, signs: { looks: 0, moist: 0, waters: 0, late: 0 }, not: [] }
    const walk = (sign: Sign, said: Said[]): void => {
      const is = nextQuestion([sign], said, known)
      if (!is || found.size === QUESTIONS.length) return
      if (!found.has(is.ask)) found.set(is.ask, { ask: is.ask, key, query: `?see=${sign}${said.length ? `&said=${said.join(".")}` : ""}` })
      for (const a of is.answers) walk(sign, [...said, a])
    }
    for (const [, all] of signsFor(tags)) for (const sign of all) walk(sign, [])
  }
  expect([...found.keys()].sort()).toEqual([...QUESTIONS].sort())
  return plants.flatMap(({ key }) => [...found.values()].filter((f) => f.key === key))
}

/** Every screen, in these languages. Half of them in each of two files, which run side by side. */
export function everyScreen(langs: readonly string[]): void {
  let house: House, elena: Page
  const PEOPLE = ["Elena", "Sara", "Ugo", "Ivo"]
  beforeAll(async () => {
    house = await openHouse()
    elena = (await house.person("Elena", { kind: "computer" })).page
    for (const who of PEOPLE.slice(1)) await house.person(who, { kind: "computer" })
  }, 60_000)
  afterAll(async () => { await house?.close() })

  async function invite(name: string): Promise<string> {
    const r = await elena.request.post("/api/invite", { data: { name, role: "adult" } })
    return new URL(((await r.json()) as { link: string }).link).pathname
  }

  const small = { width: 320, height: 640 }
  /** What was found, in all languages, before saying so. */
  let faults: string[] = []
  /** Four languages at a time, each on the phone of someone else: a PIN is good for one phone. */
  async function inEach(what: (locale: string, who: string) => Promise<void>): Promise<void> {
    const waiting = [...langs]
    faults = []
    await Promise.all(PEOPLE.map(async (who) => { for (let locale = waiting.shift(); locale; locale = waiting.shift()) await what(locale, who) }))
    expect(faults).toEqual([])
  }
  let turn = Promise.resolve()
  /** One phone at a time: all four stand on the same plant, and who answers last takes the line away from the others. */
  function alone(what: () => Promise<void>): Promise<void> { const mine = turn.then(what); turn = mine.catch(() => {}); return mine }
  /** Upright, then on its side: on the narrowest phone with two halves, and on one too narrow for them. */
  async function check(page: Page, where: string): Promise<void> {
    for (const [name, size] of [["", small], [", on its side", { width: 740, height: 360 }], [", on its side and small", { width: 667, height: 375 }]] as const) {
      if (name) await page.setViewportSize(size)
      faults.push(...(await measure(page)).map((w) => `${where}${name}: ${w}`))
    }
    await page.setViewportSize(small)
  }
  /** On the narrowest tablet, and where five photos in a line have the least room. */
  async function onComputer(page: Page, where: string): Promise<void> {
    for (const [name, size] of [["a tablet", { width: 720, height: 1000 }], ["a computer", { width: 1160, height: 700 }]] as const) {
      await page.setViewportSize(size)
      // with no family open there is no bar
      await page.waitForFunction(() => (document.querySelector("nav b") || !document.querySelector("nav")) && document.querySelector("h1, form"))
      faults.push(...(await measure(page)).map((w) => `${where}, on ${name}: ${w}`))
    }
    await page.setViewportSize(small)
  }
  /** What is done on a screen, and then looked at. */
  const on = (page: Page, locale: string) => {
    const tap = (selector: string, nth = 0) => page.locator(selector).nth(nth).click()
    const seen = (name: string) => check(page, `${locale} ${name}`)
    const open = async (path: string, name = path) => { await page.goto(path); await page.locator("h1, form").first().waitFor(); await seen(name); await onComputer(page, `${locale} ${name}`) }
    const sheet = async (name: string) => { await page.locator("dialog[open]").waitFor(); await seen(name); await tap("dialog header button") }
    return { tap, seen, open, sheet }
  }
  /** One that covers the page, with everything it may say, on the smallest phone upright and on its side: nothing cut, no word broken, and Ok in sight. */
  async function covered(page: Page, locale: string, t: Words): Promise<void> {
    const storm = page.locator("dialog.storm"), when = dates(locale), moments = ["now", "morning", "noon", "evening", "night", "tomorrow"] as const
    const all = (["cold", "hail", "wind", "heat"] as const).flatMap((kind) => moments.map((moment) => words({ kind, moment, value: kind === "wind" ? 110 : kind === "heat" ? 38 : -12, plants: [], id: "" } satisfies Warning, t, when, "")))
    const said = [...new Map([...all, [t.leaving, t.waterBefore("")], [t.leaving, t.awayQuiet]].map((s) => [s.join(), s as [string, string]])).values()]
    await page.removeLocatorHandler(storm); await page.emulateMedia({ reducedMotion: "reduce" }); await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("shown")) localStorage.removeItem(k) }); await page.reload(); await storm.waitFor(); await page.evaluate(() => document.fonts.ready)
    for (const size of [small, { width: 740, height: 360 }]) {
      await page.setViewportSize(size)
      faults.push(...(await page.evaluate((said) => {
        const out: string[] = [], of = (s: string) => document.querySelector<HTMLElement>(`.storm ${s}`)!, [h2, p, ok, say] = [of("h2"), of("p"), of(".ok"), of(".say")]
        for (const [title, lead] of said) {
          h2.textContent = title; p.textContent = lead
          for (const e of [h2, p, ok]) { e.style.overflowWrap = "normal"; if (e.scrollWidth > e.clientWidth + 1) out.push(`too wide: ${e.textContent}`); e.style.overflowWrap = "" }
          if (say.scrollWidth > say.clientWidth) out.push(`scrolls aside: ${title}`)
          const b = ok.getBoundingClientRect(); if (b.bottom > innerHeight - 8 || h2.getBoundingClientRect().top < 8) out.push(`Ok ends at ${Math.round(b.bottom)}: ${title}`)
        }
        return out
      }, said)).map((w) => `${locale} warning over the page, ${size.width} wide: ${w}`))
    }
  }
  const measure = (page: Page): Promise<string[]> => page.evaluate(() => {
    const out: string[] = [], wide = document.documentElement.clientWidth, tablet = matchMedia("(min-width: 720px) and (min-height: 500px)").matches
    if (document.documentElement.scrollWidth > wide) out.push(`page ${document.documentElement.scrollWidth} wide`)
    for (const e of document.querySelectorAll<HTMLElement>("button, input:not([hidden]), a, [role=switch]")) {
      const r = e.getBoundingClientRect()
      if (r.height < 43.5 || r.width < 43.5) out.push(`${e.textContent || e.tagName} is ${Math.round(r.width)} x ${Math.round(r.height)}`)
    }
    for (const e of document.querySelectorAll<HTMLElement>("main :not(input, .heard)")) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible") out.push(`cut: ${e.textContent}`)
    // words that leave the thing they are written on
    for (const e of document.querySelectorAll<HTMLElement>("button, a, .fact, .words, h1, h2")) {
      const box = e.getBoundingClientRect(), text = document.createRange()
      text.selectNodeContents(e)
      for (const r of text.getClientRects()) if (r.width > 1 && (r.left < box.left - 1 || r.right > Math.min(box.right, wide) + 1) && !e.querySelector(".mark")) { out.push(`leaves its place: ${e.textContent}`); break }
    }
    // a photo fills its box, whatever its shape, and never leaves it
    for (const e of document.querySelectorAll<HTMLElement>(".photo > img")) { const box = e.parentElement!, r = e.getBoundingClientRect(); if (Math.abs(r.width - box.clientWidth) > 1 || Math.abs(r.height - box.clientHeight) > 1) out.push(`a photo of ${Math.round(r.width)} x ${Math.round(r.height)} in a box of ${box.clientWidth} x ${box.clientHeight}`) }
    // on a tablet and a computer what can be done is beside its words
    if (!tablet) for (const e of document.querySelectorAll<HTMLElement>("section > header > button, .bar > button + button, .act > button:last-child:not([class])")) { const text = document.createRange(); text.selectNodeContents(e); const off = e.parentElement!.getBoundingClientRect().right - Math.max(...[...text.getClientRects()].map((r) => r.right)); if (off > 1.5) out.push(`${e.textContent} ends ${Math.round(off)} before the edge`) }
    if (tablet) for (const e of document.querySelectorAll<HTMLElement>("nav button, nav a")) { const bar = document.querySelector("nav")!.getBoundingClientRect(), b = e.getBoundingClientRect(); if (b.top < bar.top || b.bottom > bar.bottom || b.right > bar.right) out.push(`out of the bar: ${e.textContent}`) }
    if (!tablet) for (const e of document.querySelectorAll<HTMLElement>(".row > .act")) { const up = e.parentElement!.getBoundingClientRect(), b = e.getBoundingClientRect(); if (up.bottom - b.bottom < 11.5) out.push(`on the line below: ${e.textContent}`) }
    // between two things of a screen there are four distances: a title and its line, what goes back, two things alike, two parts
    // a half, or what stands around some of them, may not be there for the eye: its children are then those of the page. What stays while the rest scrolls is at no distance from it
    const column = (e: Element): Element => (getComputedStyle(e.parentElement!).display === "contents" ? column(e.parentElement!) : e.parentElement!)
    const parts = [...document.querySelectorAll<HTMLElement>(".page > *, .head > *, .half > *, .through > *, .picture > *")].filter((e) => e.getBoundingClientRect().height > 0 && !["absolute", "fixed", "sticky"].includes(getComputedStyle(e).position) && !column(e).matches(".rows, .cards, .groups"))
    parts.forEach((e, i) => {
      // what goes on in the next column is there twice: it begins with its first piece, and ends in each column with the one that is there
      const at = e.getClientRects()[0]!, above = parts.slice(0, i).filter((u) => column(u) === column(e)).flatMap((u) => [...u.getClientRects()].filter((r) => r.left < at.right && r.right > at.left).map((r) => ({ u, bottom: r.bottom }))), last = above.reduce<(typeof above)[number] | undefined>((low, x) => (low && low.bottom > x.bottom ? low : x), undefined)
      if (!last) return
      const { u: up } = last, gap = Math.round((at.top - last.bottom) * 10) / 10
      if (![0, 8, 12, 24].includes(gap)) out.push(`${gap} between ${up.textContent!.slice(0, 20)} and ${e.textContent!.slice(0, 20)}`) })
    // a field scrolls what is written in it, but its placeholder has to fit
    const pen = document.createElement("canvas").getContext("2d")!
    for (const e of document.querySelectorAll("input")) { pen.font = getComputedStyle(e).font; if (!e.value && pen.measureText(e.placeholder).width > e.clientWidth) out.push(`cut: ${e.placeholder}`) }
    return out
  })

  test("the way in: nothing is cut and every target is large enough, on narrow phones, in all languages", async () => {
    await inEach(async (locale) => {
      for (const kind of ["iphone", "android"] as const) {
        const { page, context, errors } = await house.device(kind, { locale, viewport: small })
        await page.goto(await invite("Bartolomeo"))
        await page.getByRole("textbox").waitFor()
        expect(await page.locator("html").getAttribute("lang")).toBe(locale)
        await check(page, `${kind} ${locale} invitation`)
        await page.getByRole("button").first().click()
        await page.waitForURL("**/install")
        await page.getByRole("button").first().waitFor()
        await check(page, `${kind} ${locale} install`)
        expect(errors).toEqual([])
        await context.close()
      }
      const { page, context } = await house.device("iphone", { locale, viewport: small })
      await page.goto("/")
      await page.getByRole("textbox").waitFor()
      await check(page, `${locale} sign in`)
      await context.close()
    })
  }, 60_000)

  test("the first day, without plants or places", async () => {
    await inEach(async (locale, who) => {
      const { page, context } = await house.person(who, { kind: "iphone", more: { locale, viewport: small } })
      await page.locator("header button, .page > button, .half > button").first().waitFor()
      await check(page, `${locale} no plants`)
      await page.goto("/home"); await page.locator("nav").waitFor()
      await check(page, `${locale} no places`)
      await context.close()
    })
  }, 60_000)

  test("every screen of the home", async () => {
    const place = crypto.randomUUID(), plant = crypto.randomUUID(), other = crypto.randomUUID(), odd = crypto.randomUUID(), old = crypto.randomUUID(), DAY = 86_400_000
    // everything at once, which no real day has
    Object.assign(house.sky, { 0: { tmin: 1, rain: 12 }, 1: { tmin: 1, tmax: 38, rain: 14 } })
    await town(elena)
    await house.person("Bartolomeo", { role: "young" }); await invite("Massimiliano")
    await tell(elena,
      add("place", { name: "Balcone della cameretta", kind: "balcony", faces: "NW", sun: 4, rain: 1, position: 1 }, place), add("place", { name: "Orto", kind: "garden", position: 2 }), add("place", { name: "Soggiorno", kind: "room", faces: "SE", sun: 2, position: 3 }),
      add("plant", { name: "Pomodoro cuore di bue", type: "fruitveg", place, pot: "ground" }, plant), add("plant", { name: "Timo", place, pot: "small" }, other), add("plant", { name: "Pelargonio zonale rosa della zia Bartola", type: "tropical", place, pot: "small" }, odd), ...Array.from({ length: 7 }, (_, i) => add("plant", { name: `Pianta ${i + 1}`, pot: "small", ...(i === 0 && { species: "Goeppertia makoyana", type: "tropical" }) })))
    await tell(elena, ...[["watered", 4], ["moist", 6], ["watered", 30]].map(([kind, days]) => add("answer", { plant, kind, at: Date.now() - Number(days) * DAY })), add("answer", { plant: other, kind: "watered", at: Date.now() - 1000 }),
      ...Array.from({ length: 18 }, (_, i) => add("answer", { plant: odd, kind: "watered", at: Date.now() - (i < 9 ? 3 + i * 3 : 27 + (i - 8) * 11) * DAY })))
    expect((await elena.request.put("/api/water", { data: { hardness: 32 } })).ok()).toBe(true)
    await tell(elena, add("plant", { name: "Falangio variegato del corridoio", pot: "small" }, old), { table: "plant", id: old, set: { removed: 1 } })
    await inEach(async (locale, who) => {
      const { page, context, errors } = await house.person(who, { kind: "iphone", more: { locale, viewport: small } })
      await page.addInitScript(() => { navigator.canShare = () => true })
      const { tap, open, sheet } = on(page, locale)
      const { default: t } = (await import(`../../src/words/${locale}.ts`)) as { default: Words }
      await copies(page, { copied: Date.now() - 4 * DAY, photos: 85, newest: "98.76.54" })
      await open("/", "today")
      for (const line of [t.copyStopped, t.newVersion("98.76.54"), t.offHere, t.shelter("").trim().slice(0, 5)]) await page.getByText(line).first().waitFor()
      await page.locator(".act button.small").first().waitFor(); await check(page, `${locale} today with its plants`)
      await page.unroute("**/api/sync")
      await open("/plants")
      await context.setOffline(true); await page.getByText(t.offlineNow).waitFor(); await check(page, `${locale} no network`); await context.setOffline(false)
      // a server in trouble
      await page.route("**/api/sync", (r) => r.fulfill({ status: 500, json: { error: "other" } })); await look(page); await page.getByText(t.serverDown).waitFor(); await check(page, `${locale} server down`)
      await page.unroute("**/api/sync")
      await page.route("**/api/sync", (r) => r.fulfill({ status: 503, json: { error: "limit" } })); await look(page); await page.getByText(t.limitAbout).waitFor(); await check(page, `${locale} over the limit`)
      await page.unroute("**/api/sync")
      await open("/bin"); await tap(".bad"); await sheet("empty the bin")
      await open(`/plant/${odd}`, "plant unlike itself")
      await page.getByText(t.sooner, { exact: true }).waitFor()
      await tap(".soil .when button"); await sheet("why")
      await page.getByText(t.sooner, { exact: true }).click(); await sheet("a larger pot")
      await open(`/plant/${other}`, "plant already watered")
      await open(`/plant/${plant}`, "plant")
      await alone(async () => { await tap(".answers button"); await page.locator(".said").waitFor(); await check(page, `${locale} still moist`); await tap(".answers button"); await page.locator(".said").waitFor({ state: "detached" }) })
      await open(`/plant/${plant}/edit`, "plant form")
      await tap(".fact"); await page.locator("dialog input").fill("me"); await page.locator(".found button").nth(3).waitFor(); await check(page, `${locale} search`); await page.locator("dialog input").fill("qwertyuiop"); await page.getByText(t.notFound).waitFor(); await check(page, `${locale} not found`); await page.getByRole("button", { name: t.typeAsk, exact: true }).click(); await page.locator("dialog [role=radio]").first().waitFor(); await sheet("the types")
      await tap(".fact", 1); await sheet("types")
      await tap(".bad"); await sheet("remove a plant")
      await open("/home")
      await open(`/place/${place}`, "place")
      await tap(".fact"); await sheet("faces")
      await tap(".fact", 1); await page.getByText(t.sunHow).waitFor(); await sheet("sun")
      await tap(".fact", 3); await sheet("rain")
      await open(`/place/${place}/edit`, "place form")
      await tap(".bad"); await sheet("remove a place")
      await open("/place/new")
      await tap("[role=radio]", 1); await check(page, `${locale} new balcony`)
      await copies(page, { copied: Date.now(), photos: 85, newest: "98.76.54" })
      await open("/settings"); await page.getByText(t.photosFull).waitFor(); await check(page, `${locale} settings, photos full`)
      await page.getByText(t.downloadAll).click(); await page.getByText(t.saveFile).waitFor(); await check(page, `${locale} the file is ready`)
      await page.unroute("**/api/sync")
      await open("/sources")
      await open("/area"); await page.getByText(t.distilledBetter).waitFor(); await check(page, `${locale} hard water`)
      await page.locator("form input").nth(1).fill("x"); await page.locator("form button:not([role])").click(); await page.getByText(t.errors.hardness).waitFor(); await check(page, `${locale} not a hardness`)
      await page.locator("form input").first().fill("Mila"); await page.locator(".row").nth(1).waitFor(); await check(page, `${locale} towns`)
      await open("/family")
      await page.locator("button.open").first().click(); await sheet("an invitation")
      await page.locator("a.open", { hasNotText: who }).first().click(); await page.locator(".row .act button").first().waitFor(); await check(page, `${locale} someone's page`)
      await tap(".row .act button"); await sheet("disconnect a phone")
      await tap(".bad"); await sheet("remove a person")
      await tap("button.second"); await page.locator(".pin").waitFor(); await check(page, `${locale} a pin for someone`)
      // one's own: with a drawing, so that the letter can be chosen too
      expect((await page.request.put("/api/picture", { data: { picture: "frog" } })).ok()).toBe(true)
      await page.goto("/family"); await page.locator("a.open", { hasText: who }).locator("svg[data-drawing]").waitFor(); await page.locator("a.open", { hasText: who }).click()
      await page.getByRole("button", { name: t.picture.change, exact: true }).click(); await page.getByText(t.picture.letter, { exact: true }).waitFor(); await check(page, `${locale} pictures`); await onComputer(page, `${locale} pictures`)
      const file = page.locator("dialog input[type=file]:not([capture])")
      await file.setInputFiles({ name: "p.jpg", mimeType: "image/jpeg", buffer: Buffer.from("none") }); await page.getByText(t.errors.photo).waitFor(); await check(page, `${locale} no photo`)
      await file.setInputFiles(await picture(page)); await page.getByRole("application").locator("img").waitFor(); await check(page, `${locale} a photo to move`); await onComputer(page, `${locale} a photo to move`)
      await open("/family")
      await page.getByRole("button", { name: t.otherPin, exact: true }).click(); await page.locator("output, .pin").first().waitFor(); await check(page, `${locale} pin`)
      await tap("button.second"); await page.locator("form input").fill("Sara"); await check(page, `${locale} invite`)
      await tap("form button:not([role])"); await page.locator(".link").waitFor(); await check(page, `${locale} link`)
      await open("/add")
      await page.locator("[type=search]").fill("Zia Bartola"); await page.getByText(t.notFound).waitFor(); await check(page, `${locale} by name`)
      await tap(".own button"); await page.waitForURL("**/add/where"); await check(page, `${locale} where`)
      await open("/add/names", "names")
      // names from the photos: found, unsure, still looking; then each trouble
      let unblock = () => {}
      const wait = new Promise<void>((go) => { unblock = go })
      let trouble = "names-down"
      const answers = [{ guesses: [{ species: "Pelargonium peltatum", score: 0.9 }, { species: "Hoya kerrii", score: 0.1 }] }, { guesses: [] }]
      await context.route("**/api/recognise", async (r) => { const is = answers.shift(); if (is) { await r.fulfill({ json: is }); return } await wait; await r.fulfill({ status: 503, json: { error: trouble } }) })
      await page.locator("input[type=file]").setInputFiles(await picture(page)); await page.getByText(t.neverEat).waitFor()
      for (const colour of ["#a33", "#33a"]) await page.locator("input[type=file]").setInputFiles(await picture(page, colour))
      await page.getByText(t.dontKnow).waitFor(); await page.locator(`input[placeholder="${t.lookingFor}"]`).waitFor(); await check(page, `${locale} names from photos`)
      await tap(".what", 1); await page.getByRole("heading", { name: t.fromPhoto }).waitFor(); await sheet("guesses")
      unblock()
      for (trouble of ["names-down", "names-limit", "no-names"] as const) { await page.goto("/add/names"); await page.getByText(t.errors[trouble as "no-names"]).waitFor(); await check(page, `${locale} ${trouble}`) }
      await tap(".what", 3); await page.getByRole("button", { name: t.askPhoto }).waitFor(); await sheet("ask the photo")
      await open("/settings"); await page.locator(".half > button").last().click(); await page.getByRole("alert").waitFor(); await check(page, `${locale} leaving with plants to finish`)
      expect(errors.filter((e) => !/status of 50[03]/.test(e)), locale).toEqual([])
      await context.close()
    })
  }, 150_000)

  test("the garden, a holiday, and what is wrong with a plant", async () => {
    // a home of its own, on a day of spring
    const spring = await openHouse(), at = (iso: string) => Date.parse(`${iso}T10:00:00Z`), id = () => crypto.randomUUID()
    try {
      const page = (await spring.person("Elena", { kind: "computer" })).page
      for (const who of PEOPLE.slice(1)) await spring.person(who, { kind: "computer" })
      await town(page); await page.request.put("/api/water", { data: { hardness: 32 } })
      const garden = id(), balcony = id(), tomatoes = id(), peas = id(), over = id(), basil = id(), ficus = id(), tried = id(), acid = id(), bedroom = id(), orchid = id(), rose = id()
      const asked = questions([{ key: orchid, plant: { type: "orchid", species: "Phalaenopsis amabilis", pot: "small" }, place: { kind: "room" } }, { key: ficus, plant: { type: "tropical", species: "Ficus elastica", pot: "medium" }, place: { kind: "balcony" } }, { key: tomatoes, plant: { type: "fruitveg", species: "Solanum lycopersicum", pot: "small" }, place: { kind: "balcony" } }, { key: rose, plant: { type: "shrub", species: "Rosa", pot: "ground" }, place: { kind: "garden" } }])
      const cures = CAUSES.filter((c) => !CURES[c].fine)
      const crop = (key: string, name: string, species: string, set: object, kind: "sown" | "planted", day: string) => [add("plant", { name, species, type: "fruitveg", place: garden, pot: "ground", ...set }, key), add("answer", { plant: key, kind, at: at(day) })]
      await tell(page, add("place", { name: "Orto dietro la casa della zia", kind: "garden", position: 1, soil: "clay" }, garden), add("place", { name: "Balcone della cameretta", kind: "balcony", faces: "N", sun: 1, position: 2 }, balcony),
        ...crop(tomatoes, "Pomodori cuore di bue", "Solanum lycopersicum", { place: balcony, pot: "small", amount: "12 piante" }, "sown", "2026-02-01"), ...crop(peas, "Piselli rampicanti", "Lathyrus oleraceus", { amount: "2 file" }, "sown", "2025-12-20"), ...crop(over, "Peperoni", "Capsicum annuum", {}, "planted", "2025-05-01"),
        add("plant", { name: "Basilico", species: "Ocimum basilicum", type: "herb", place: balcony, pot: "medium" }, basil), add("plant", { name: "Potos", species: "Epipremnum aureum", type: "tropical", place: balcony, pot: "medium" }, tried), add("plant", { name: "Ficus elastica variegato", species: "Ficus elastica", type: "tropical", place: balcony, pot: "medium" }, ficus),
        add("plant", { name: "Camelia", species: "Camellia japonica", type: "shrub", place: balcony, pot: "large" }, acid), add("answer", { plant: acid, kind: "watered", at: at("2026-01-02") }), add("answer", { plant: ficus, kind: "watered", at: at("2026-01-20") }),
        ...["2026-03-02", "2026-03-12", "2026-03-22", "2026-03-30"].map((day, i) => add("answer", { plant: ficus, kind: i ? "moist" : "watered", at: at(day) })), add("answer", { plant: tried, kind: "trouble", note: "yellow.all.wet", at: at("2026-03-10") }),
        add("place", { name: "Camera dei ragazzi", kind: "room", position: 3 }, bedroom), add("plant", { name: "Orchidea", species: "Phalaenopsis amabilis", type: "orchid", place: bedroom, pot: "small" }, orchid), add("plant", { name: "Rosa della nonna", species: "Rosa", type: "shrub", place: garden, pot: "ground" }, rose),
        ...cures.map((c, i) => add("answer", { plant: basil, kind: "trouble", note: `slow.${c}`, at: at("2026-03-31") + i })))
      await tell(page, { table: "plant", id: over, set: { ended: at("2025-10-10") } })
      const { name, mimeType, buffer } = await picture(page), shot = { name, mimeType, buffer }
      for (const day of ["2026-03-31", "2026-04-01"]) { const key = id(); await tell(page, add("answer", { plant: basil, kind: "photo", note: "mites", at: at(day) + 60_000 }, key)); expect((await page.request.put(`/api/photo/${key}`, { multipart: { plant: basil, at: String(at(day) + 60_000), small: shot, full: shot } })).ok()).toBe(true) }
      const visit = async (locale: string, who: string) => {
        const { page, context, errors } = await spring.person(who, { kind: "iphone", more: { locale, viewport: small } })
        await context.clock.setSystemTime(at("2026-04-01"))
        return { page, context, errors, ...on(page, locale) }
      }
      await inEach(async (locale, who) => {
        const { context, open, tap, sheet } = await visit(locale, who)
        await open("/away", "no holiday"); await tap("button.fact"); await sheet("the day to leave")
        await context.close()
      })
      await tell(page, { table: "home", id: "home", set: { away_from: "2026-04-02", away_to: "2026-04-22" } })
      await inEach(async (locale, who) => {
        const { page, context, errors, tap, seen, open, sheet } = await visit(locale, who), { default: t } = (await import(`../../src/words/${locale}.ts`)) as { default: Words }, { default: w } = (await import(`../../src/words/trouble/${locale}.ts`)) as { default: TroubleWords }
        await open("/", "today, the evening before"); await page.getByText(t.leaving, { exact: true }).waitFor(); await page.getByText(w.isBetter("Potos")).waitFor()
        await open("/away", "a holiday"); await page.getByText(t.dropDates).waitFor()
        await open(`/place/${garden}`, "garden"); await tap("button.fact"); await sheet("soils")
        await open(`/place/${balcony}`, "seedlings on the balcony"); await page.getByText(t.toDo, { exact: true }).waitFor()
        await open(`/place/${garden}/sow`, "sow"); await page.getByText(t.soonOn, { exact: true }).waitFor()
        await tap("section > button"); await sheet("sow one")
        await open(`/plant/${tomatoes}`, "seedlings"); await tap("button.fact"); await sheet("the day it was sown")
        await open(`/plant/${peas}`, "crop"); await open(`/plant/${peas}/edit`, "crop form"); await open(`/plant/${over}`, "past crop")
        await open("/area", "frost"); await open("/home", "home with a holiday")
        await open(`/plant/${tried}`, "plant with a trouble"); await open(`/today/${tried}/help?better=wet`, "is it better"); await page.getByText(w.worse, { exact: true }).waitFor()
        await open(`/plant/${acid}`, "plant to feed")
        await page.getByText(t.watering.water, { exact: true }).click(); await sheet("how to water"); await page.getByText(t.feeding.now, { exact: true }).click(); await page.getByText(t.foods.acid, { exact: true }).waitFor(); await sheet("the feed")
        // by the address, as going back does: without opening the app again
        const go = (query: string) => page.evaluate((q) => { history.pushState(history.state, "", q); dispatchEvent(new PopStateEvent("popstate", { state: history.state })) }, query)
        const title = (text: string) => page.getByRole("heading", { level: 1, name: text, exact: true }).waitFor()
        // they are laid out alike: upright is the narrowest, and one of each is looked at on its side and on a computer too
        const upright = async (name: string) => { faults.push(...(await measure(page)).map((w) => `${locale} ${name}: ${w}`)) }
        let on = ""
        for (const { ask, key, query } of asked) {
          if (key !== on) { await open(`/plant/${key}/help`, `the signs of ${key === orchid ? "an orchid" : key === ficus ? "a ficus" : key === tomatoes ? "a tomato" : "a rose"}`); on = key }
          await go(query); await title(w.asks[ask][0]); await upright(ask)
        }
        await seen("a question"); await onComputer(page, `${locale} a question`)
        await go("?on=beetle.holes.spots"); await page.getByText(w.goOn(3), { exact: true }).waitFor(); await seen("three signs")
        await go("?see=beetle&said=tufts"); await title(w.causes.japan[0]); await seen("one to report")
        await open(`/plant/${ficus}/help?see=yellow.fall.gnats&said=wetsoil.firm`, "the causes"); await page.getByText(w.beside, { exact: true }).waitFor(); await page.locator("[aria-expanded]").nth(1).waitFor()
        for (const other of await page.locator("[aria-expanded]").all()) await other.click()
        await seen("all the causes, open")
        await open(`/plant/${ficus}/help?see=gnats&not=${CAUSES.join(".")}`, "it does not know"); await title(w.unknown)
        await open(`/plant/${tomatoes}/help?see=curl&said=old.moistsoil`, "nothing wrong"); await title(w.fine)
        await open(`/plant/${basil}`, "plant with every trouble"); await open(`/plant/${basil}/help?cure=mites`, "a cure")
        await go("?better=mites"); await page.getByText(w.retake, { exact: true }).waitFor(); await page.locator(".shot img").nth(1).waitFor(); await seen("then and now"); await onComputer(page, `${locale} then and now`)
        for (const cure of cures) { await go(`?cure=${cure}`); await title(w.causes[cure][0].replace(/\s*[?？]$/, "")); await upright(`the cure of ${cure}`) }
        for (const [day, text] of [["2026-04-10", t.awayQuiet], ["2026-04-23", t.wereWatered]] as const) { await context.clock.setSystemTime(at(day)); await open("/", `today, ${day}`); await page.getByText(text, { exact: true }).waitFor(); await seen(day) }
        await page.getByText(t.feeding.now, { exact: true }).waitFor()
        expect(errors, locale).toEqual([])
        await context.close()
      })
    } finally { await spring.close() }
  }, 150_000)

  test("the jobs of the month and of the year, the photos through time, and what to buy", async () => {
    // a home of its own, on a day of spring
    const spring = await openHouse(), at = (iso: string) => Date.parse(`${iso}T10:00:00Z`), id = () => crypto.randomUUID()
    try {
      const page = (await spring.person("Elena", { kind: "computer" })).page
      for (const who of PEOPLE.slice(1)) await spring.person(who, { kind: "computer" })
      const bath = id(), kitchen = id(), balcony = id(), monstera = id(), shots = [id(), id(), id()]
      const kinds: [name: string, species: string, place: string, key?: string][] = [["Monstera deliciosa della zia Bartola", "Monstera deliciosa", bath, monstera], ["Calatea", "Goeppertia makoyana", bath], ["Ficus elastica variegato", "Ficus elastica", kitchen], ["Croton", "Codiaeum variegatum", kitchen], ["Rosa", "Rosa", balcony], ["Salvia", "Salvia officinalis", balcony], ["Limone", "Citrus × limon", balcony]]
      await tell(page, add("place", { name: "Bagno", kind: "room", faces: "N", position: 1 }, bath), add("place", { name: "Cucina grande con la veranda", kind: "room", faces: "E", position: 2 }, kitchen), add("place", { name: "Terrazzo", kind: "balcony", sun: 7, position: 3 }, balcony), { table: "home", id: "home", set: { have: "feed.cactus soil.house" } },
        ...kinds.flatMap(([name, species, place, key = id()]) => [add("plant", { name, species, place, pot: "medium" }, key), ...["2025-01-10", "2026-03-30"].map((day) => add("answer", { plant: key, kind: "watered", at: at(day) }))]))
      const { name, mimeType, buffer } = await picture(page)
      for (const [i, shot] of shots.entries()) expect((await page.request.put(`/api/photo/${shot}`, { multipart: { plant: monstera, at: String(at(`2026-0${i + 1}-15`)), small: { name, mimeType, buffer }, full: { name, mimeType, buffer } } })).ok()).toBe(true)
      await tell(page, { table: "plant", id: monstera, set: { photo: shots[2] } })
      await inEach(async (locale, who) => {
        const { page, context, errors } = await spring.person(who, { kind: "iphone", more: { locale, viewport: small } }), { default: t } = (await import(`../../src/words/${locale}.ts`)) as { default: Words }
        await context.clock.setSystemTime(at("2026-04-02"))
        const { open, tap, sheet } = on(page, locale)
        await open("/", "today with the jobs"); await page.getByText(t.round.title, { exact: true }).waitFor(); await page.getByText(t.month.title, { exact: true }).waitFor()
        await open("/month")
        for (const title of [t.month.repot, t.month.prune, t.month.photos, t.spots.group]) await page.getByRole("heading", { name: title, exact: true }).waitFor()
        await page.getByText(t.clean.title, { exact: true }).waitFor()
        await page.getByText(t.round.found, { exact: true }).click(); await sheet("insects on which plant")
        await open("/shopping"); for (const title of [t.feed, t.shopping.soils, t.shopping.got]) await page.getByRole("heading", { name: title, exact: true }).waitFor()
        await open(`/plant/${monstera}`, "plant in the wrong light"); await page.getByText(t.spots.little, { exact: true }).click(); await sheet("the places")
        await page.getByText(t.near.ask, { exact: true }).click(); await sheet("where in the room"); await page.getByText(t.sources, { exact: true }).click(); await page.locator(".basis").nth(5).waitFor(); await sheet("the sources of a plant")
        await open(`/plant/${monstera}/year`, "a plant's year"); await page.getByText(t.repotted, { exact: true }).click(); await sheet("a new pot")
        await open(`/plant/${monstera}/photos`, "photos through time"); await tap(".bad"); await sheet("take a photo away")
        await open("/home", "home with the month"); await open(`/place/${bath}`, "place with too little light")
        expect(errors, locale).toEqual([])
        await context.close()
      })
    } finally { await spring.close() }
  }, 150_000)
  test("what the weather asks for, at each hour, and the new plants", async () => {
    const stormy = await openHouse(), H = 3_600_000, rome = clock("Europe/Rome"), midnight = rome.start(rome.day(Date.now())), at = (h: number) => midnight + h * H, id = () => crypto.randomUUID()
    try {
      const page = (await stormy.person("Elena", { kind: "computer" })).page
      for (const who of PEOPLE.slice(1)) await stormy.person(who, { kind: "computer" })
      const balcony = id(), there = (name: string, days: number, more: object) => { const plant = id(); return [add("plant", { name, pot: "medium", place: balcony, type: "herb", ...more }, plant), add("answer", { plant, kind: "watered", at: at(9) - days * DAY })] }
      await tell(page, add("place", { name: "Balcone della cameretta", kind: "balcony", rain: 1, position: 1 }, balcony), ...there("Monstera deliciosa della zia Bartola", 80, { type: "climber", species: "Monstera deliciosa" }), ...there("Ulivo", 70, { type: "tree" }), ...there("Pomodori cuore di bue", 22, { type: "fruitveg", species: "Solanum lycopersicum" }), ...there("Lavanda", 22, { type: "mediterranean" }), 
        // one of these would be due just today, and the rain lets it wait
        ...[[1, "small"], [1, "medium"], [2, "medium"], [2, "large"], [3, "large"]].flatMap(([days, pot]) => there(`Menta ${days}`, Number(days) + 0.25, { pot })))
      Object.assign(stormy.sky, { 0: { tmin: 5, tmax: 36, rain: 30 }, 1: { tmin: 5, tmax: 37 } })
      // what is over by the morning, and what is to come in the day, in the evening and at night
      for (const [hour, begins] of [[9.5, 14], [16, 19], [20, 24]] as const) {
        stormy.hours = (t) => { const h = (t - midnight) / H; return h >= begins && h < begins + 2 ? { t: -12, code: 96, gust: 110, rain: 1 } : h >= 1 && h < 6 ? { rain: 7, snow: 2 } : (hour < 12 ? h >= -6 && h < -4 : h >= 10 && h < 12) ? { code: 96 } : h >= -96 && h < -48 ? { t: 15, wet: 95 } : {} }
        await town(page)
        await inEach(async (locale, who) => {
          const { page, context, errors } = await stormy.person(who, { kind: "iphone", more: { locale, viewport: small } }), { default: t } = (await import(`../../src/words/${locale}.ts`)) as { default: Words }
          await context.clock.setSystemTime(at(hour))
          await page.goto("/"); await page.locator("h1").waitFor(); await look(page)
          for (const kind of ["cold", "hail", "wind", "heat", "rain", "soak", "snow", "after", "blight", "fresh"]) await page.locator(`[data-warning=${kind}]`).waitFor()
          await on(page, locale).seen(`warnings at ${hour}`); await onComputer(page, `${locale} warnings at ${hour}`)
          if (hour === 16) { await page.getByRole("button", { name: t.pair(t.round.found, t.warn.fresh(2)) }).click(); await on(page, locale).sheet("insects on which new plant"); await covered(page, locale, t) }
          expect(errors).toEqual([]); await context.close()
        })
      }
    } finally { await stormy.close() }
  }, 150_000)

  test("more than one family, with the longest names", async () => {
    const LONG = "Appartamento dei nonni a San Bartolomeo", at = (family: string) => ({ headers: { "x-home": family } })
    const make = async (p: Page, data: object) => ((await (await p.request.post("/api/family", { data })).json()) as { id: string }).id
    const carla = (await house.person("Carla", { kind: "computer" })).page
    const { rows } = (await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { member: { id: string; name: string }[] } }, idOf = (name: string) => rows.member.find((m) => m.name === name)!.id
    const nonni = await make(elena, { name: LONG, first: "Casa in campagna vicino a Castelfranco", people: PEOPLE.slice(1).map(idOf) }), theirs = await make(carla, { name: "Suoceri di Massimiliano e Bartolomea" })
    await tellIn(elena, nonni, add("plant", { name: "Rincospermo vicino al cancello", pot: "small" }))
    const link = new URL(((await (await carla.request.post("/api/invite", { data: { name: "Elena", role: "adult" }, ...at(theirs) })).json()) as { link: string }).link).pathname
    await inEach(async (locale, who) => {
      const { page, context, errors } = await house.person(who, { kind: "iphone", more: { locale, viewport: small } }), { tap, open, sheet, seen } = on(page, locale)
      const { default: t } = (await import(`../../src/words/${locale}.ts`)) as { default: Words }, name = page.getByRole("button", { name: t.inFamily(t.families.yours, LONG) })
      /** The server refuses this once, and the page says why. */
      const says = async (first: string, path: string, json: object, then: string, why: string) => { await page.route(path, (r) => (r.request().method() === "POST" ? r.fulfill({ status: 409, json }) : r.fallback())); if (first) await tap(first); await page.locator(`${then}:not([aria-disabled])`).last().click(); await page.getByRole("alert").getByText(why).waitFor(); await page.unroute(path) }
      // the phone opens this family again only once it has given something
      await page.goto(`/?family=${nonni}`); await name.waitFor(); await page.getByText("Rincospermo").first().waitFor()
      const [above, title] = await Promise.all([name.locator("span"), page.locator("h1")].map(async (e) => (await e.boundingBox())!))
      if (above!.y + above!.height > title!.y + 1) faults.push(`${locale}: the name of the family is over the title`)
      await seen("today of a family"); await onComputer(page, `${locale} today of a family`)
      // the narrowest tablet that has the name in the bar
      await page.setViewportSize({ width: 820, height: 1000 }); await page.locator("nav").getByRole("button").waitFor(); await check(page, `${locale} today of a family on a tablet`); await page.setViewportSize(small)
      for (const path of ["/plants", "/home", "/add"]) { await open(path, `${path} of a family`); await expect.poll(() => name.count()).toBe(1) }
      await name.click(); await page.getByRole("radio", { checked: false }).getByText(/\p{L}/u).nth(1).waitFor(); await sheet("families"); await name.click(); await page.locator("dialog[open]").waitFor(); await onComputer(page, `${locale} families`)
      await open("/family", "a family"); await open("/family/edit"); await tap(".bad", 0); await sheet("leave a family"); await says(".bad", "**/api/leave-family", { error: "others-out" }, "dialog .yes", t.errors["others-out"]); await sheet("the others would be out"); await tap(".bad", 1); await sheet("delete a family"); await tap("form button:not([type=button])", 0); await page.waitForURL("**/family")
      await open("/family/new"); await tap("form > .half > button:last-of-type, form button:not([type])"); await page.getByRole("alert").waitFor(); await seen("a family without a name")
      await page.locator("form input").first().fill(LONG); await says("", "**/api/family", { error: "by-link", who: PEOPLE.map(idOf) }, "form button:not([type])", t.families.byLink("").split(/[:：]/)[0]!); await seen("they come with a link"); await onComputer(page, `${locale} they come with a link`)
      await open("/settings", "settings of a family")
      await page.goto("/?family=home"); await page.locator("nav").waitFor()
      // as if there were only that one, and then none: the server says so
      const me = (await (await page.request.get("/api/me")).json()) as { families: { id: string }[] }, only = async (open: boolean) => { await page.route("**/api/me", (r) => r.fulfill({ json: { ...me, ...(open ? {} : { home: null, role: null }), families: me.families.filter((f) => !open || f.id === "home" || f.id === nonni).map((f) => ({ ...f, removed: open && f.id === "home" ? 0 : Date.now() })) } })) }
      await only(true); await page.goto("/family"); await page.getByText(t.bin, { exact: true }).waitFor(); await seen("a family in the bin"); await onComputer(page, `${locale} a family in the bin`)
      // something waits there on this phone, and a plant is half added
      const loses = async (name: string) => { await page.getByRole("button", { name: t.signOut, exact: true }).click(); await page.getByRole("alert").getByText(t.families.inBin).waitFor(); await seen(name); await onComputer(page, `${locale} ${name}`) }
      await page.evaluate((photos) => { localStorage.setItem(photos, JSON.stringify([{ id: "one", plant: "one", at: 0 }])); localStorage.setItem("adding", JSON.stringify({ plants: [{ id: "one", name: "", photo: null, guesses: [] }] })) }, ownName("photos", nonni))
      await page.goto("/settings"); await loses("leaving with a family in the bin"); await page.evaluate(() => { localStorage.removeItem("adding") }); await page.unroute("**/api/me")
      await only(false); await page.goto("/"); await page.getByText(t.families.none, { exact: true }).waitFor(); await seen("no family open"); await loses("leaving with no family open"); await page.evaluate((photos) => { localStorage.removeItem(photos) }, ownName("photos", nonni)); await page.unroute("**/api/me")
      await page.goto("/"); await page.locator("nav").waitFor()
      if (who !== "Paolo") { await open(`/family/${idOf("Carla")}`, "someone with a family of their own"); await page.getByText(t.families.own).waitFor() }
      await page.goto(link); await page.getByText(t.families.notNow, { exact: true }).waitFor(); await seen("invited into one more")
      for (const why of ["invite-expired", "invite-used", "invite-unknown"] as const) {
        await page.route("**/api/invite/*", (r) => r.fulfill({ status: 410, json: { error: why } }))
        await page.goto(link); await page.getByText(t.errors[why]).waitFor(); await page.getByRole("button", { name: t.openApp }).waitFor(); await seen(`in, and ${why}`); await page.unroute("**/api/invite/*")
      }
      // nothing can be written and nobody answers: what is done stays in memory, and the family does not change
      await page.goto(`/?family=${nonni}`); const water = page.getByRole("button", { name: t.pair(t.watered, "Rincospermo"), exact: false }).first(); await water.waitFor()
      await page.evaluate(() => { IDBDatabase.prototype.transaction = () => { throw new DOMException("full", "QuotaExceededError") } }); await cut(context)
      await water.click(); await name.click(); await tap("dialog [role=radio][aria-checked=false]"); await page.locator("dialog [role=alert]").getByText(t.keepOpen).waitFor(); await seen("the family cannot change"); await onComputer(page, `${locale} the family cannot change`)
      expect(errors, locale).toEqual([])
      // a phone that closes has its network back for a moment: what waits in memory would leave, and the plant be watered for the languages that come after
      await page.goto("about:blank"); await context.close()
    })
  }, 120_000)
}
