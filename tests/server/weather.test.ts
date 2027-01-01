import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import type { Hours } from "../../shared/hours.ts"
import type { Exchange } from "../../shared/types.ts"
import worker from "../../server/index.ts"
import { call, HOST } from "./call.ts"
import { DAY, home, person, post } from "./people.ts"

const FIELDS = { et0_fao_evapotranspiration: 3.2, precipitation_sum: 0, shortwave_radiation_sum: 17, temperature_2m_min: 9, temperature_2m_max: 19 }
const MILANO = { name: "Milano", lat: 45.46427, lon: 9.18951, tz: "Europe/Rome" }
/** Everything asked of Open-Meteo, played here: no test calls the real one. */
let asked: URL[] = [], days = 3, bend: (daily: Record<string, unknown[]>) => unknown = (d) => d, down = false
/** The hours have a request of their own. */
let hourly: (h: Record<string, unknown[]>) => unknown = (h) => h, still = false
const iso = (n: number) => new Date(Date.parse("2027-04-12T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10)
beforeEach(() => {
  asked = []; days = 3; bend = (d) => d; down = false; hourly = (h) => h; still = false
  vi.spyOn(globalThis, "fetch").mockImplementation(async (to) => {
    const url = new URL(to instanceof Request ? to.url : String(to))
    // the years of the past have their tests in garden.test.ts
    if (url.hostname === "archive-api.open-meteo.com") return Response.json({})
    asked.push(url)
    if (down) throw new Error("no answer")
    if (url.hostname === "geocoding-api.open-meteo.com") {
      if (url.searchParams.get("name") !== "Milano") return Response.json({ generationtime_ms: 1 })
      return Response.json({ results: [{ id: 1, name: "Milano", latitude: 45.46427, longitude: 9.18951, country: "Italia", admin1: "Lombardia", timezone: "Europe/Rome" }, { id: 2, name: "Milano", latitude: 30.7, longitude: -96.8, country: "Stati Uniti", timezone: "America/Chicago" }, { id: 3, name: "Rotto" }] })
    }
    if (url.searchParams.has("hourly")) {
      if (still) return new Response("no", { status: 500 })
      const from = (Math.floor(Date.now() / DAY) - 6) * DAY, all = Array.from({ length: 240 }, (_, i) => i)
      return Response.json({ hourly: hourly({ time: all.map((i) => from / 1000 + i * 3600), temperature_2m: all.map(() => 4.26), weather_code: all.map(() => 3), wind_gusts_10m: all.map(() => 20), precipitation: all.map((i) => i / 100), snowfall: all.map(() => 0), relative_humidity_2m: all.map(() => 61.4) }) })
    }
    const daily: Record<string, unknown[]> = { time: Array.from({ length: days }, (_, i) => iso(i)) }
    for (const [k, v] of Object.entries(FIELDS)) daily[k] = Array.from({ length: days }, () => v)
    return Response.json({ daily: bend(daily) })
  })
})
afterEach(() => { vi.restoreAllMocks() })

const put = (cookie: string, body: unknown) => call("/api/town", { method: "PUT", body: JSON.stringify(body), headers: { cookie } })
const sync = async (cookie: string, since = 0) => (await post("/api/sync", { since, changes: [] }, cookie)).json<Exchange>()
async function at(when: string): Promise<void> {
  const scheduledTime = new Date(when)
  vi.setSystemTime(scheduledTime)
  await worker.scheduled(createScheduledController({ scheduledTime, cron: "*/30 * * * *" }), env)
}

test("a town is looked up by name, through us", async () => {
  const elena = await home(), look = async (name: string, lang = "it") => (await post("/api/town/search", { name, lang }, elena)).json()
  expect(await look(" Milano ")).toEqual({ towns: [{ ...MILANO, where: "Lombardia, Italia" }, { name: "Milano", where: "Stati Uniti", lat: 30.7, lon: -96.8, tz: "America/Chicago" }] })
  expect(asked[0]!.searchParams.get("language")).toBe("it")
  expect(await look("Nessuno", "zh-Hans")).toEqual({ towns: [] })
  expect(asked[1]!.searchParams.get("language")).toBe("zh")
  expect((await post("/api/town/search", { name: "Milano" })).status).toBe(401)
  expect((await post("/api/town/search", { name: "" }, elena)).status).toBe(400)
  down = true
  expect((await post("/api/town/search", { name: "Milano" }, elena)).status).toBe(502)
})

test("the town and its weather reach the other phones, and it leaves rounded", async () => {
  const elena = await home(), bruno = await person(elena), before = await sync(bruno)
  expect(before.rows.home).toEqual([{ id: "home", rev: expect.any(Number), name: null, town: null, lat: null, tz: "Europe/Rome", hardness: null, copied: null, photos: 0, away_from: null, away_to: null, frost_last: null, frost_late: null, frost_first: null, looked: null, have: null, newest: null, hours: null }])
  expect((await put(elena, MILANO)).status).toBe(200)
  expect(asked).toHaveLength(2)
  expect(Object.fromEntries(asked[0]!.searchParams)).toMatchObject({ latitude: "45.46", longitude: "9.19", timezone: "Europe/Rome", past_days: "92" })
  const news = await sync(bruno, before.rev)
  expect(news.rows.home).toMatchObject([{ town: "Milano", lat: 45.46, tz: "Europe/Rome" }])
  expect(news.rows.weather.map(({ rev, ...w }) => w)).toEqual([0, 1, 2].map((i) => ({ id: iso(i), et0: 3.2, rain: 0, radiation: 17, tmin: 9, tmax: 19 })))
  // where exactly they are is nobody's business, not even the phones'
  expect(JSON.stringify(news)).not.toContain("9.19")
})

test("another town takes the place of the first", async () => {
  const elena = await home()
  await put(elena, MILANO)
  bend = (d) => ({ ...d, temperature_2m_min: [1, 1, 1] })
  await put(elena, { name: "Torino", lat: 45.07, lon: 7.68, tz: "Europe/Rome" })
  const { rows } = await sync(elena)
  expect(rows.home).toMatchObject([{ town: "Torino" }])
  expect(rows.weather.map((w) => w.tmin)).toEqual([1, 1, 1])
})

test("only an adult chooses it, and only a real one", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young")
  expect((await put(paolo, MILANO)).status).toBe(403)
  expect((await put("", MILANO)).status).toBe(401)
  for (const wrong of [{ lat: 91 }, { lon: "9" }, { tz: "Luna/Mare" }, { name: "" }, { lat: null }]) expect((await put(elena, { ...MILANO, ...wrong })).status, JSON.stringify(wrong)).toBe(400)
  expect(asked).toHaveLength(0)
  expect((await sync(elena)).rows.home).toMatchObject([{ town: null }])
})

test("chosen while the weather does not answer: the town stays, the weather comes with the next run", async () => {
  const elena = await home()
  down = true
  expect((await put(elena, MILANO)).status).toBe(200)
  expect((await sync(elena)).rows).toMatchObject({ home: [{ town: "Milano" }], weather: [] })
  down = false
  await at("2027-04-13T16:30:00Z")
  expect(asked.findLast((u) => u.searchParams.has("daily"))!.searchParams.get("past_days")).toBe("92")
  expect((await sync(elena)).rows.weather).toHaveLength(3)
})

test("every six hours, and only what changed travels", async () => {
  const elena = await home()
  await at("2027-04-13T05:00:00Z")
  expect(asked, "no town, nothing to ask").toHaveLength(0)
  vi.setSystemTime(new Date("2027-04-13T06:00:00Z"))
  await put(elena, MILANO)
  const { rev } = await sync(elena)
  await at("2027-04-13T06:30:00Z")
  await at("2027-04-13T11:30:00Z")
  expect(asked).toHaveLength(2)
  bend = (d) => ({ ...d, precipitation_sum: [0, 5, 0] })
  await at("2027-04-13T12:00:00Z")
  expect(asked).toHaveLength(4)
  expect(asked[2]!.searchParams.get("past_days")).toBe("2")
  const news = await sync(elena, rev)
  expect(news.rows.weather.map((w) => [w.id, w.rain])).toEqual([[iso(1), 5]])
  await at("2027-04-13T18:00:00Z")
  expect((await sync(elena, news.rev)).rows.weather).toEqual([])
})

const hoursOf = async (cookie: string) => { const [is] = (await sync(cookie)).rows.home; return { rev: is!.rev, ...(JSON.parse(is!.hours ?? "{}") as Partial<Hours>) } }
test("the hours come with the days: what fell in the hour before its time is moved to the hour in which it fell", async () => {
  vi.setSystemTime(new Date("2027-04-13T06:00:00Z")); const elena = await home()
  hourly = (h) => { h.temperature_2m![5] = 999; h.wind_gusts_10m![8] = 70; h.weather_code![9] = 96; return h }
  await put(elena, MILANO)
  const url = asked.find((u) => u.searchParams.has("hourly"))!
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ latitude: "45.46", timezone: "GMT", timeformat: "unixtime", past_days: "6", forecast_days: "4" })
  const { from, t, code, gust, rain, snow, wet } = await hoursOf(elena)
  expect(from).toBe(Date.parse("2027-04-07T00:00:00Z"))
  expect([t, code, gust, rain, snow, wet].map((l) => l!.length)).toEqual([240, 240, 240, 240, 240, 240])
  expect([t![4], t![5], wet![0]]).toEqual([4.3, null, 61])
  expect([rain![99], rain![239], gust![7], gust![8], code![8], code![9]]).toEqual([1, null, 70, 20, 96, 3])
})

test("the hours fail alone, and those of before stay", async () => {
  vi.setSystemTime(new Date("2027-04-13T06:00:00Z")); const elena = await home(); await put(elena, MILANO)
  const before = await hoursOf(elena)
  bend = (d) => ({ ...d, precipitation_sum: [7, 7, 7] })
  for (const wrong of ["down", null, { time: [1, 2, 3] }, { time: "x" }]) {
    still = wrong === "down"; hourly = () => wrong
    await at(new Date(Date.now() + 7 * 3_600_000).toISOString())
    expect(await hoursOf(elena)).toEqual(before)
  }
  expect((await sync(elena)).rows.weather.map((w) => w.rain)).toEqual([7, 7, 7])
})

test("another town forgets the hours, and the same again do not travel", async () => {
  vi.setSystemTime(new Date("2027-04-13T06:00:00Z")); const elena = await home(); await put(elena, MILANO)
  const { rev } = await hoursOf(elena)
  await at("2027-04-13T12:30:00Z"); expect((await hoursOf(elena)).rev).toBe(rev)
  still = true; await put(elena, { ...MILANO, name: "Torino", lat: 45.07, lon: 7.68 })
  expect((await sync(elena)).rows.home[0]!.hours).toBeNull()
  // a phone does not write them
  const r = await (await post("/api/sync", { since: 0, changes: [{ table: "home", id: "home", set: { hours: "{}" } }] }, elena)).json<Exchange>()
  expect(r.refused).toEqual(["home"])
})

test("days that make no sense are left out, the good ones are kept", async () => {
  const elena = await home()
  days = 6
  bend = (d) => ({ ...d, temperature_2m_min: [9, null, "9", -400, 9, 9], time: [...d.time!.slice(0, 5), "domani"] })
  await put(elena, MILANO)
  expect((await sync(elena)).rows.weather.map((w) => w.id)).toEqual([iso(0), iso(4)])
  // and an answer that is something else entirely changes nothing, nor stops the rest of the run
  for (const nonsense of [null, "x", {}, { time: 5 }]) { bend = () => nonsense; await at("2027-04-14T16:30:00Z") }
  expect((await sync(elena)).rows.weather).toHaveLength(2)
})

test("each person decides on their own reminders, and nobody else's", async () => {
  const elena = await home(), bruno = await person(elena), { rows } = await sync(elena)
  expect(rows.member).toMatchObject([{ name: "Elena", remind: 1, remind_at: "18:30", cold: 1 }, { name: "Bruno" }])
  const [e, b] = rows.member.map((m) => m.id), change = async (cookie: string, id: string, set: object, more = {}) => (await (await post("/api/sync", { since: 0, changes: [{ table: "member", id, set, ...more }] }, cookie)).json<Exchange>()).refused
  expect(await change(bruno, b!, { remind_at: "08:00", cold: 0 })).toEqual([])
  expect(await change(bruno, e!, { remind: 0 })).toEqual([e])
  for (const set of [{ remind_at: "8" }, { remind_at: "18:10" }, { remind_at: "24:00" }, { remind: 2 }, { name: "Altro" }, { role: "adult" }, { removed: 1 }]) expect(await change(bruno, b!, set), JSON.stringify(set)).toEqual([b])
  expect(await change(bruno, b!, { remind: 0 }, { add: true })).toEqual([b])
  expect((await sync(elena)).rows.member).toMatchObject([{ remind: 1, remind_at: "18:30" }, { remind_at: "08:00", cold: 0 }])
})

test.each(["ask", "still"])("%s, when to ask, is a number of days or nothing", async (field) => {
  const elena = await home(), id = crypto.randomUUID()
  const set = async (ask: unknown) => (await (await post("/api/sync", { since: 0, changes: [{ table: "plant", id, set: { [field]: ask } }] }, elena)).json<Exchange>()).refused.length
  await post("/api/sync", { since: 0, changes: [{ table: "plant", id, add: true, set: { name: "Basilico", pot: "medium" } }] }, elena)
  expect((await sync(elena)).rows.plant).toMatchObject([{ [field]: null }])
  expect(await Promise.all([4.25, null, 0].map(set))).toEqual([0, 0, 0])
  expect(await Promise.all([-1, 5000, "4", {}].map(set))).toEqual([1, 1, 1, 1])
})

test("answers given from a message go in like the others, and nothing else comes back", async () => {
  const elena = await home(), plant = crypto.randomUUID(), id = crypto.randomUUID()
  const r = await post("/api/changes", { changes: [{ table: "plant", id: plant, add: true, set: { name: "Basilico", pot: "small" } }, { table: "answer", id, add: true, set: { plant, kind: "all", at: Date.now() } }, { table: "answer", id: "x", set: {} }] }, elena)
  expect(await r.json()).toEqual({ refused: ["x"] })
  expect((await sync(elena)).rows.answer).toMatchObject([{ id, kind: "all" }])
  expect((await post("/api/changes", { changes: [] })).status).toBe(401)
})

test.each(["read", "write"])("over the free %s limit of the day, it says so", async (what) => {
  const elena = await home(), over = () => { throw new Error(`D1_ERROR: Your account has exceeded D1's free tier daily row ${what} limit. Upgrade to a paid plan or wait until tomorrow (midnight UTC) to continue.`) }
  const r = await worker.fetch(new Request(`${HOST}/api/sync`, { method: "POST", body: "{}", headers: { cookie: elena } }), { ...env, DB: { prepare: over, batch: over } } as never)
  expect([r.status, await r.json()]).toEqual([503, { error: "limit" }])
})
