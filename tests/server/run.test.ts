// The half-hourly run with more than one family: each by itself, and none silences or stops another.
import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { beforeEach, expect, test, vi } from "vitest"
import { families } from "../../server/families.ts"
import worker from "../../server/index.ts"
import type { Account, Change } from "../../shared/types.ts"
import { browser } from "./browser.ts"
import { call } from "./call.ts"
import { listen } from "./guard.ts"
import { DAY, family, home, me, MINUTE, of, person, post } from "./people.ts"

type Phone = Awaited<ReturnType<typeof browser>>
let sent: Request[], asked: URL[], /** The same towns again, hour by hour. */ hourly: URL[], down: string[], elena: string, nonni: string, phone: Phone
const change = (cookie: string, at: string | undefined, ...changes: Change[]) => post("/api/changes", { changes }, cookie, of(at))
const register = (cookie: string, b: Phone) => call("/api/push", { method: "PUT", body: JSON.stringify(b.subscription), headers: { cookie } })
/** Never watered: it waits at once. */
async function plant(cookie: string, at: string | undefined, name: string, place?: string): Promise<string> {
  const id = crypto.randomUUID()
  await change(cookie, at, { table: "plant", id, add: true, set: { name, pot: "medium", ...(place && { place }) } })
  return id
}
async function run(iso: string): Promise<void> {
  const scheduledTime = new Date(iso)
  vi.setSystemTime(scheduledTime)
  await worker.scheduled(createScheduledController({ scheduledTime, cron: "*/30 * * * *" }), env)
}
interface Said { title: string; body: string; navigate: string; data: { tag: string; family?: string } }
const said = async (b = phone) => (await Promise.all(sent.filter((r) => r.url === b.subscription.endpoint).map(async (r) => (await b.open(r.clone())).notification as Said))).sort((x, y) => x.title.localeCompare(y.title))
const titles = async (b = phone) => (await said(b)).map((m) => m.title)
const town = (at: string | undefined, lat: number, tried: number | null = null) => env.DB.prepare("UPDATE home SET town = 'x', lat = ?, lon = 9, weather_at = ?, weather_tried = ?, frost_last = 80 WHERE id = ?").bind(lat, tried, tried, at ?? "home").run()

beforeEach(async () => {
  sent = []; asked = []; hourly = []; down = []
  vi.spyOn(console, "warn").mockImplementation(() => {})
  vi.spyOn(globalThis, "fetch").mockImplementation(async (to, init) => {
    const url = new URL(to instanceof Request ? to.url : String(to))
    if (!url.hostname.endsWith("open-meteo.com")) { sent.push(new Request(to as string, init)); return new Response(null, { status: 201 }) }
    ;(url.searchParams.has("hourly") ? hourly : asked).push(url)
    if (down.includes(url.searchParams.get("latitude")!)) return new Response(null, { status: 500 })
    const time = ["2027-04-13", "2027-04-14"], all = (v: number) => time.map(() => v)
    return Response.json({ daily: { time, et0_fao_evapotranspiration: all(5), precipitation_sum: all(0), shortwave_radiation_sum: all(20), temperature_2m_min: all(20), temperature_2m_max: all(38) } })
  })
  elena = await home(); nonni = await family(elena, "Nonni", { first: "Casa nostra" }); phone = await browser("elena"); await register(elena, phone)
  return () => { vi.restoreAllMocks() }
})

test("each family has its own message, with its name for whoever is in more than one", async () => {
  const bruno = await person(elena), his = await browser("bruno"); await register(bruno, his)
  await plant(elena, undefined, "Basilico"); await plant(elena, nonni, "Anturio"); await plant(elena, nonni, "Aloe")
  await run("2027-04-13T16:30:00Z")
  expect(await said()).toMatchObject([
    { title: "Casa nostra: 1 pianta da controllare", body: "Basilico", navigate: "https://potsy.test/?family=home", data: { family: "home" } },
    { title: "Nonni: 2 piante da controllare", body: "Aloe e Anturio", navigate: `https://potsy.test/?family=${nonni}`, data: { family: nonni } },
  ])
  // one does not take the place of the other on the phone, nor at the service that delivers them
  expect(new Set((await said()).map((m) => m.data.tag)).size).toBe(2)
  const topics = sent.map((r) => r.headers.get("topic")!)
  expect(new Set(topics.slice(0, 3)).size).toBeGreaterThan(1)
  for (const t of topics) expect(t).toMatch(/^[\w-]{1,32}$/)
  // whoever has one family sees what they saw before
  expect(await said(his)).toMatchObject([{ title: "1 pianta da controllare", navigate: "https://potsy.test/?family=home", data: { tag: "day", family: "home" } }])

  await run("2027-04-13T17:00:00Z")
  expect(sent).toHaveLength(3)
})

test("whoever is only in the second one hears of it without its name, and can answer from the message", async () => {
  const anna = await person(elena, "Anna", "adult", nonni), hers = await browser("anna"); await register(anna, hers)
  await plant(elena, nonni, "Aloe")
  await run("2027-04-13T16:30:00Z")
  expect(await said(hers)).toMatchObject([{ title: "1 pianta da controllare", data: { family: nonni } }])
})

test("each family at the time chosen for it", async () => {
  await plant(elena, undefined, "Basilico"); await plant(elena, nonni, "Aloe")
  await change(elena, nonni, { table: "member", id: ((await me(elena)) as Account).id, set: { remind_at: "20:00" } })
  await run("2027-04-13T16:30:00Z")
  expect(await titles()).toEqual(["Casa nostra: 1 pianta da controllare"])
  await run("2027-04-13T18:00:00Z")
  expect(await titles()).toEqual(["Casa nostra: 1 pianta da controllare", "Nonni: 1 pianta da controllare"])
})

test("putting one off leaves the other as it is", async () => {
  await plant(elena, undefined, "Basilico"); await plant(elena, nonni, "Aloe")
  await run("2027-04-13T16:30:00Z"); sent = []
  await post("/api/push/later", { endpoint: phone.subscription.endpoint }, elena, of(nonni))
  await run("2027-04-13T18:30:00Z")
  expect(await titles()).toEqual(["Nonni: 1 pianta da controllare"])
})

test("a family where something goes wrong does not stop the others", async () => {
  const third = await family(elena, "Suoceri")
  await plant(elena, undefined, "Basilico"); await plant(elena, nonni, "Aloe"); await plant(elena, third, "Ficus")
  await env.DB.prepare("UPDATE home SET tz = 'Nowhere/None' WHERE id = ?").bind(nonni).run()
  await run("2027-04-13T16:30:00Z")
  expect(await titles()).toEqual(["Casa nostra: 1 pianta da controllare", "Suoceri: 1 pianta da controllare"])
})

test("a family in the bin says nothing", async () => {
  await plant(elena, nonni, "Aloe")
  await env.DB.prepare("UPDATE home SET removed = ? WHERE id = ?").bind(Date.now(), nonni).run()
  await run("2027-04-13T16:30:00Z")
  expect(sent).toHaveLength(0)
})

test("strong heat is news in each family", async () => {
  for (const [at, lat] of [[undefined, 45], [nonni, 41]] as const) {
    await town(at, lat)
    const place = crypto.randomUUID()
    await change(elena, at, { table: "place", id: place, add: true, set: { name: "Balcone", kind: "balcony", position: 1 } }, { table: "member", id: ((await me(elena)) as Account).id, set: { remind: 0 } })
    await plant(elena, at, "Basilico", place)
  }
  await run("2027-04-13T15:00:00Z"); await run("2027-04-13T15:30:00Z")
  expect((await titles()).map((t) => t.split(":")[0])).toEqual(["Casa nostra", "Nonni"])
  // and a phone is told once of each
  await run("2027-04-13T16:00:00Z")
  expect(sent).toHaveLength(2)
})

test("what a family has is read once a run, also when there is more than one thing to say", async () => {
  await town(undefined, 45, Date.parse("2027-04-13T16:00:00Z")); await plant(elena, undefined, "Basilico")
  const read: string[] = [], stop = listen(env.DB, (sql) => { if (/SELECT \* FROM plant/.test(sql)) read.push(sql) })
  await run("2027-04-13T16:30:00Z")
  stop()
  expect(read).toHaveLength(2)
})

test("every run begins with another family", async () => {
  const third = await family(elena, "Suoceri"), order = async (n: number) => (await families(env, n * 30 * 60_000)).map((f) => f.id), first = await order(0)
  expect([...first].sort()).toEqual(["home", nonni, third].sort())
  expect(await order(1)).toEqual([first[1], first[2], first[0]])
  expect(await order(3)).toEqual(first)
})

test("at the same time of the day it is another one's turn each day, however many they are", async () => {
  const evening = Date.parse("2027-04-13T16:30:00Z"), first = async (at: number) => (await families(env, at))[0]!.id
  for (let n = 2; n <= 12; n++) {
    if (n > 2) await family(elena, `Famiglia ${n}`)
    const days = await Promise.all(Array.from({ length: n }, (_, d) => first(evening + d * DAY)))
    expect([n, new Set(days).size]).toEqual([n, n])
    expect([n, await first(evening + 30 * MINUTE) === days[0]]).toEqual([n, false])
  }
})

test("the forecast is asked for one town a run, the one that has waited longest", async () => {
  const third = await family(elena, "Suoceri"), long = Date.parse("2027-04-13T01:00:00Z"), forecasts = () => asked.filter((u) => u.hostname === "api.open-meteo.com").map((u) => u.searchParams.get("latitude"))
  // the third has no town: nothing is asked for it, and it holds nobody up
  await town(undefined, 45, long + 1000); await town(nonni, 41, long)
  await run("2027-04-13T09:00:00Z"); await run("2027-04-13T09:30:00Z"); await run("2027-04-13T10:00:00Z")
  expect(forecasts()).toEqual(["41", "45"])
  expect((await env.DB.prepare("SELECT home, count(*) AS n FROM weather GROUP BY home ORDER BY n").all()).results).toEqual(expect.arrayContaining([{ home: "home", n: 2 }, { home: nonni, n: 2 }]))
  expect(third).toBeTruthy()
})

test("families of the same town have one forecast, asked for once", async () => {
  const third = await family(elena, "Suoceri"), long = Date.parse("2027-04-13T01:00:00Z"), got = async () => (await env.DB.prepare("SELECT home, count(*) AS n FROM weather GROUP BY home").all<{ home: string; n: number }>()).results
  // one of them had its own two hours ago: it takes the new one too, and from then on they go together
  await town(undefined, 45, long); await town(nonni, 45, long + 120 * MINUTE); await town(third, 41, long + 1000)
  await run("2027-04-13T09:00:00Z")
  expect(asked.map((u) => u.searchParams.get("latitude"))).toEqual(["45"])
  expect((await got()).sort((a, b) => a.home.localeCompare(b.home))).toEqual([{ home: "home", n: 2 }, { home: nonni, n: 2 }].sort((a, b) => a.home.localeCompare(b.home)))
  expect(hourly.map((u) => u.searchParams.get("latitude"))).toEqual(["45"])
  for (const at of ["09:30", "10:00", "14:30"]) await run(`2027-04-13T${at}:00Z`)
  expect(asked.map((u) => u.searchParams.get("latitude"))).toEqual(["45", "41"])
  await run("2027-04-13T15:00:00Z")
  expect(asked.map((u) => u.searchParams.get("latitude"))).toEqual(["45", "41", "45"])
})

test("when one of the town has no weather yet, all the days that one misses are asked for", async () => {
  await town(undefined, 45, Date.parse("2027-04-13T01:00:00Z")); await town(nonni, 45)
  await run("2027-04-13T09:00:00Z")
  expect(asked.map((u) => u.searchParams.get("past_days"))).toEqual(["92"])
  await env.DB.prepare("UPDATE home SET weather_at = ?, weather_tried = ? WHERE id = 'home'").bind(1, 1).run()
  await run("2027-04-13T09:30:00Z")
  expect(asked.map((u) => u.searchParams.get("past_days"))).toEqual(["92", "2"])
})

test("a town that does not answer is tried once, whoever lives there, and one in the bin gets nothing", async () => {
  const third = await family(elena, "Suoceri")
  await town(undefined, 41, 1); await town(nonni, 41, 2); await town(third, 45, 3); down = ["41"]
  await run("2027-04-13T09:00:00Z"); await run("2027-04-13T09:30:00Z")
  expect(asked.map((u) => u.searchParams.get("latitude"))).toEqual(["41", "45"])
  down = []; await env.DB.prepare("UPDATE home SET removed = ? WHERE id = ?").bind(Date.now(), nonni).run()
  await run("2027-04-13T10:00:00Z")
  expect((await env.DB.prepare("SELECT DISTINCT home FROM weather").all<{ home: string }>()).results.map((r) => r.home).sort()).toEqual(["home", third].sort())
})

test("the frosts of a town are learnt once, and whoever comes to live there has them at once", async () => {
  const put = (at?: string) => call("/api/town", { method: "PUT", body: JSON.stringify({ name: "Milano", lat: 45.46, lon: 9.19, tz: "Europe/Rome" }), headers: { cookie: elena, ...of(at) } })
  const years = () => asked.filter((u) => u.hostname === "archive-api.open-meteo.com").length, frost = async (id: string) => env.DB.prepare("SELECT frost_last, frost_late, frost_first FROM home WHERE id = ?").bind(id).first()
  await put()
  expect(years()).toBe(1)
  await env.DB.prepare("UPDATE home SET frost_last = 80, frost_late = 95, frost_first = 320 WHERE id = 'home'").run()
  await put(nonni)
  expect(years()).toBe(1)
  expect(await frost(nonni)).toEqual({ frost_last: 80, frost_late: 95, frost_first: 320 })
})

test("one that misses the frosts of its town gets them with the next weather, whoever's turn it is", async () => {
  await town(undefined, 45, 1); await town(nonni, 45, 2)
  await env.DB.prepare("UPDATE home SET frost_last = NULL WHERE id = ?").bind(nonni).run()
  await run("2027-04-13T09:00:00Z")
  expect(await env.DB.prepare("SELECT frost_last FROM home WHERE id = ?").bind(nonni).first()).toEqual({ frost_last: 80 })
  expect(asked.map((u) => u.hostname)).toEqual(["api.open-meteo.com"])
})

test("a family whose forecast does not come lets the others have theirs", async () => {
  await town(undefined, 45, 2); await town(nonni, 41, 1); down = ["41"]
  await run("2027-04-13T09:00:00Z"); await run("2027-04-13T09:30:00Z")
  expect(asked.map((u) => u.searchParams.get("latitude"))).toEqual(["41", "45"])
  // in half an hour it is its turn again
  await run("2027-04-13T10:00:00Z")
  expect(asked.at(-1)!.searchParams.get("latitude")).toBe("41")
})

test("how many plants of a family wait today, for the list of one's families", async () => {
  await plant(elena, undefined, "Basilico"); await plant(elena, nonni, "Aloe"); await plant(elena, nonni, "Anturio")
  const due = async (at?: string) => (await call("/api/due", { headers: { cookie: elena, ...of(at) } })).json()
  expect(await due()).toEqual({ due: 1 })
  expect(await due(nonni)).toEqual({ due: 2 })
})
