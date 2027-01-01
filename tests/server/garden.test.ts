// What a garden and a holiday need from the server: who may write what, when it stops freezing there, and when to be quiet.
import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import worker from "../../server/index.ts"
import { frosts } from "../../server/weather.ts"
import { dayNumber, isoDay } from "../../shared/day.ts"
import type { Change, Exchange } from "../../shared/types.ts"
import { browser } from "./browser.ts"
import { call } from "./call.ts"
import { home, person, post } from "./people.ts"

const MILANO = { name: "Milano", lat: 45.46427, lon: 9.18951, tz: "Europe/Rome" }
let asked: URL[] = [], sent: Request[] = [], down = false, lowest: (iso: string) => number | null = () => 10
beforeEach(() => {
  asked = []; sent = []; down = false; lowest = () => 10
  vi.spyOn(globalThis, "fetch").mockImplementation(async (to, init) => {
    const request = new Request(to as string, init), url = new URL(request.url)
    if (!url.hostname.endsWith("open-meteo.com")) { sent.push(request); return new Response(null, { status: 201 }) }
    asked.push(url)
    if (url.hostname !== "archive-api.open-meteo.com") return Response.json({ daily: { time: [] } })
    if (down) return new Response("busy", { status: 503 })
    const from = dayNumber(url.searchParams.get("start_date")!), to_ = dayNumber(url.searchParams.get("end_date")!), time = Array.from({ length: to_ - from + 1 }, (_, i) => isoDay(from + i))
    return Response.json({ daily: { time, temperature_2m_min: time.map(lowest) } })
  })
})
afterEach(() => { vi.restoreAllMocks() })

const put = (cookie: string, body: unknown) => call("/api/town", { method: "PUT", body: JSON.stringify(body), headers: { cookie } })
const sync = async (cookie: string, ...changes: Change[]) => (await post("/api/sync", { since: 0, changes }, cookie)).json<Exchange>()
const id = () => crypto.randomUUID()
async function at(when: string): Promise<void> {
  const scheduledTime = new Date(when)
  vi.setSystemTime(scheduledTime)
  await worker.scheduled(createScheduledController({ scheduledTime, cron: "*/30 * * * *" }), env)
}

test("an adult sets the holiday, a young person does not, and only days are taken", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young"), away = (from: unknown, to: unknown): Change => ({ table: "home", id: "home", set: { away_from: from, away_to: to } })
  expect((await sync(elena, away("2027-04-24", "2027-05-02"))).rows.home).toMatchObject([{ away_from: "2027-04-24", away_to: "2027-05-02" }])
  expect((await sync(paolo, away(null, null))).refused).toEqual(["home"])
  for (const wrong of ["2027-02-31", "24/4/2027", "2027-4-24", 20270424, ""]) expect((await sync(elena, away(wrong, "2027-05-02"))).refused, String(wrong)).toEqual(["home"])
  // nothing else of the home passes this way, and there is no other home
  for (const set of [{ town: "Roma" }, { lat: 1 }, { frost_last: 3 }, { copied: 1 }]) expect((await sync(elena, { table: "home", id: "home", set })).refused).toEqual(["home"])
  expect((await sync(elena, { table: "home", id: "home", add: true, set: { away_from: null } })).refused).toEqual(["home"])
  expect((await sync(elena, away(null, null))).rows.home).toMatchObject([{ away_from: null, away_to: null }])
})

test("the look for insects and what is in the cupboard: anyone writes them, only as they should be", async () => {
  vi.setSystemTime(Date.parse("2027-04-24T10:00:00Z"))
  const elena = await home(), paolo = await person(elena, "Paolo", "young"), set = (set: object): Change => ({ table: "home", id: "home", set: { ...set } })
  expect((await sync(paolo, set({ looked: "2027-04-24" }), set({ have: "feed.green soil.cactus" }))).rows.home).toMatchObject([{ looked: "2027-04-24", have: "feed.green soil.cactus" }])
  // not together with what only an adult decides
  expect((await sync(paolo, set({ looked: "2027-04-25", away_from: null }))).refused).toEqual(["home"])
  for (const wrong of [{ looked: isoDay(Math.floor(Date.now() / 86_400_000) + 3) }, { looked: "today" }, { looked: 5 }, { have: "" }, { have: "Feed" }, { have: "feed.green " }, { have: "feed.green  soil.house" }, { have: "feed" }, { have: Array(41).fill("feed.green").join(" ") }]) expect((await sync(elena, set(wrong))).refused, JSON.stringify(wrong)).toEqual(["home"])
  expect((await sync(elena, set({ looked: null, have: null }))).rows.home).toMatchObject([{ looked: null, have: null }])
})

test("the soil of a place, how many of a crop, when it ended, and what was wrong", async () => {
  const elena = await home(), place = id(), plant = id(), trouble = id()
  const { rows, refused } = await sync(elena,
    { table: "place", id: place, add: true, set: { name: "Orto", kind: "garden", position: 1, soil: "clay" } },
    { table: "plant", id: plant, add: true, set: { name: "Piselli", pot: "ground", place, amount: "2 file" } },
    { table: "answer", id: trouble, add: true, set: { plant, kind: "trouble", at: Date.now() - 1000, note: "yellow.all.wet" } },
    { table: "plant", id: plant, set: { ended: 1_800_000_000_000 } })
  expect(refused).toEqual([])
  expect(rows.place).toMatchObject([{ soil: "clay" }]); expect(rows.plant).toMatchObject([{ amount: "2 file", ended: 1_800_000_000_000 }]); expect(rows.answer).toMatchObject([{ note: "yellow.all.wet" }])
  for (const [table, set] of [["place", { soil: "gold" }], ["plant", { amount: "x".repeat(21) }], ["plant", { ended: -1 }], ["plant", { ended: "ieri" }]] as const) expect((await sync(elena, { table, id: table === "place" ? place : plant, set })).refused, JSON.stringify(set)).toHaveLength(1)
  expect((await sync(elena, { table: "answer", id: id(), add: true, set: { plant, kind: "trouble", at: 1, note: "<b>" } })).refused).toHaveLength(1)
  // many signs at once, and the steps of a cure: sixteen words, and no more
  const long = (n: number) => Array(n).fill("fruitspots").join(".")
  expect((await sync(elena, { table: "answer", id: id(), add: true, set: { plant, kind: "trouble", at: 1, note: long(16) } }, { table: "answer", id: id(), add: true, set: { plant, kind: "cured", at: 1, note: "mites.rinse" } })).refused).toEqual([])
  expect((await sync(elena, { table: "answer", id: id(), add: true, set: { plant, kind: "trouble", at: 1, note: long(17) } })).refused).toHaveLength(1)
  // put back among the others
  expect((await sync(elena, { table: "plant", id: plant, set: { ended: null } })).rows.plant).toMatchObject([{ ended: null }])
})

const years = (min: (month: number, day: number, year: number) => number) => {
  const from = dayNumber("2006-01-01"), time = Array.from({ length: dayNumber("2026-01-01") - from }, (_, i) => isoDay(from + i))
  return [time, time.map((d) => min(Number(d.slice(5, 7)), Number(d.slice(8)), Number(d.slice(0, 4))))] as const
}
const on = (n: number) => isoDay(dayNumber("2025-01-01") + n - 1).slice(5)
test("the last frost of spring and the first of autumn: the usual one, and the one that is late", () => {
  // it freezes until the 20th of March, in two years of twenty until the 10th of April, and again from the 23rd of November
  const milano = frosts(...years((m, d, y) => (m < 3 || (m === 3 && d <= 20) || (y >= 2024 && (m === 3 || (m === 4 && d <= 10))) || m === 12 || (m === 11 && d >= 23) ? -1 : 8)), false)
  expect([on(milano.last), on(milano.late), on(milano.first)]).toEqual(["03-20", "04-10", "11-23"])
  // the other way round in the south
  const south = frosts(...years((m, d) => (m === 7 || (m === 8 && d <= 30) || m === 6 || (m === 5 && d >= 12) ? 0 : 8)), true)
  expect([on(south.last), on(south.late), on(south.first)]).toEqual(["08-30", "08-30", "05-12"])
  // a frost now and then is not a habit
  expect(frosts(...years((m, d, y) => (y === 2012 && m === 2 && d === 3 ? -2 : 8)), false)).toEqual({ last: 0, late: 0, first: 0 })
  expect(frosts(...years((m) => (m < 3 ? -1 : 8)), false)).toMatchObject({ first: 0 })
  // days nobody measured say nothing
  const [time, min] = years((m) => (m === 1 ? -1 : 8))
  expect(on(frosts(time, min.map((v, i) => (time[i]!.endsWith("01-31") ? null : v)), false).last)).toBe("01-30")
})

test("it is asked once for a town, again for another and after a failure", async () => {
  vi.setSystemTime(new Date("2027-04-12T10:00:00Z"))
  const elena = await home(), history = () => asked.filter((u) => u.hostname.startsWith("archive"))
  lowest = (d) => (d.slice(5) <= "03-20" || d.slice(5) >= "11-23" ? -1 : 8)
  down = true
  expect((await put(elena, MILANO)).status).toBe(200)
  expect((await sync(elena)).rows.home).toMatchObject([{ town: "Milano", frost_last: null, frost_late: null, frost_first: null }])
  down = false
  await at("2027-04-12T16:30:00Z")
  expect(history()).toHaveLength(2)
  expect(Object.fromEntries(history()[1]!.searchParams)).toEqual({ latitude: "45.46", longitude: "9.19", start_date: "2007-01-01", end_date: "2026-12-31", daily: "temperature_2m_min", timezone: "Europe/Rome" })
  const { frost_last, frost_late, frost_first } = (await sync(elena)).rows.home[0]!
  expect([on(frost_last!), on(frost_late!), on(frost_first!)]).toEqual(["03-20", "03-20", "11-23"])
  await at("2027-04-13T04:30:00Z"); await at("2027-04-13T16:30:00Z")
  expect(history()).toHaveLength(2)
  // whole, but empty: it says nothing, and is asked again
  lowest = () => null
  await put(elena, { ...MILANO, name: "Lontano", lat: 40 })
  expect((await sync(elena)).rows.home).toMatchObject([{ frost_last: null, frost_late: null, frost_first: null }])
  lowest = () => 8
  await put(elena, { ...MILANO, name: "Altrove", lat: 38 })
  expect(history()).toHaveLength(4)
  expect((await sync(elena)).rows.home).toMatchObject([{ frost_last: 0, frost_late: 0, frost_first: 0 }])
})

test("nobody is reminded while they are away, and the evening before it names who would not last", async () => {
  vi.setSystemTime(new Date("2027-04-20T10:00:00Z"))
  const elena = await home(), phone = await browser("elena"), basil = id(), cactus = id(), peas = id(), wet = id(), fern = id(), ivy = id()
  await call("/api/push", { method: "PUT", body: JSON.stringify(phone.subscription), headers: { cookie: elena } })
  const plant = (id: string, name: string, more = {}): Change => ({ table: "plant", id, add: true, set: { name, pot: "small", ...more } })
  const water = (plant: string, at = Date.now()): Change => ({ table: "answer", id: id(), add: true, set: { plant, kind: "watered", at } })
  await sync(elena, plant(basil, "Basilico"), plant(cactus, "Cactus", { type: "succulent" }), plant(peas, "Piselli"), plant(wet, "Menta"), plant(fern, "Felce"), plant(ivy, "Edera"), water(fern), water(ivy), water(basil), water(cactus), water(peas), water(wet),
    { table: "plant", id: basil, set: { ask: 2 } }, { table: "plant", id: cactus, set: { ask: 9 } }, { table: "plant", id: fern, set: { ask: 6 } }, { table: "plant", id: ivy, set: { ask: 40 } }, { table: "plant", id: peas, set: { ask: 1, ended: Date.now() } }, { table: "plant", id: wet, set: { ask: 2 } },
    { table: "home", id: "home", set: { away_from: "2027-04-24", away_to: "2027-05-02" } })
  const last = async () => (await phone.open(sent.at(-1)!.clone())).notification as { title: string; body: string; data: Record<string, unknown> }
  // an ended crop asks for nothing
  await at("2027-04-22T16:30:00Z")
  expect(sent).toHaveLength(1); expect(await last()).toMatchObject({ body: "Basilico e Menta" })
  vi.setSystemTime(new Date("2027-04-23T09:00:00Z")); await sync(elena, water(wet))
  await at("2027-04-23T16:30:00Z")
  expect(sent).toHaveLength(2)
  const eve = await last()
  expect(eve).toMatchObject({ title: "Domani partite", body: "Da bagnare prima di partire: Basilico e Felce", data: { all: "Tutte annaffiate" } })
  expect([...(eve.data.plants as string[])].sort()).toEqual([basil, fern].sort())
  for (const day of ["24", "27", "30"]) await at(`2027-04-${day}T16:30:00Z`)
  await at("2027-05-01T16:30:00Z")
  expect(sent).toHaveLength(2)
  await at("2027-05-02T16:30:00Z")
  expect(sent).toHaveLength(3); expect(await last()).toMatchObject({ body: "Basilico, Cactus, Felce e Menta" })
})
