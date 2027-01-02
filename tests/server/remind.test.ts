// When a message leaves, what it says, and what can be answered from it.
import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import worker from "../../server/index.ts"
import { dayNumber, isoDay } from "../../shared/day.ts"
import type { Answer, Change } from "../../shared/types.ts"
import { browser } from "./browser.ts"
import { call } from "./call.ts"
import { home, person, post, second } from "./people.ts"

let sent: Request[] = [], answer = 201, elena = "", phone: Awaited<ReturnType<typeof browser>>
const ids: Record<string, string> = {}
const change = (cookie: string, ...changes: Change[]) => post("/api/changes", { changes }, cookie)
const register = (cookie: string, b: typeof phone) => call("/api/push", { method: "PUT", body: JSON.stringify(b.subscription), headers: { cookie } })
/** Watered so many days before the evening of the 13th, and to be asked about after `ask` typical days. */
async function plant(name: string, days: number | null, ask: number | null, more: object = {}): Promise<void> {
  const id = (ids[name] = crypto.randomUUID())
  await change(elena, { table: "plant", id, add: true, set: { name, pot: "medium", ...more } })
  if (days !== null) await change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: id, kind: "watered", at: Date.now() - days * 86_400_000 } })
  if (ask !== null) await change(elena, { table: "plant", id, set: { ask } })
}
/** Days counted from the 13th of April: typical ones, where nothing else is said. */
async function weather(of: (day: number) => { et0?: number; rain?: number; tmin?: number; tmax?: number }): Promise<void> {
  const first = dayNumber("2027-04-13")
  await env.DB.batch(Array.from({ length: 40 }, (_, i) => i - 30).map((n) => { const w = { et0: 3.5, rain: 0, tmin: 12, tmax: 20, ...of(n) }; return env.DB.prepare("INSERT OR REPLACE INTO weather (home, id, rev, et0, rain, radiation, tmin, tmax) VALUES ('home', ?, 1, ?, ?, 13.3, ?, ?)").bind(isoDay(first + n), w.et0, w.rain, w.tmin, w.tmax) }))
}
async function at(iso: string): Promise<void> {
  const scheduledTime = new Date(iso)
  vi.setSystemTime(scheduledTime)
  await worker.scheduled(createScheduledController({ scheduledTime, cron: "*/30 * * * *" }), env)
}
/** The weather hour by hour, from the day before the 13th: what each hour has, by the clock at home. */
async function hours(of: (day: number, hour: number) => { t?: number; code?: number; gust?: number }): Promise<void> {
  const from = Date.parse("2027-04-11T22:00:00Z"), list = Array.from({ length: 120 }, (_, i) => ({ t: 12, code: 1, gust: 20, ...of(Math.floor(i / 24) - 1, i % 24) })), none = list.map(() => 0)
  await env.DB.prepare("UPDATE home SET hours = ?").bind(JSON.stringify({ from, t: list.map((h) => h.t), code: list.map((h) => h.code), gust: list.map((h) => h.gust), rain: none, snow: none, wet: none })).run()
}
const said = async (n = -1) => { const m = (await phone.open(sent.at(n)!.clone())).notification as { title: string; body: string; app_badge?: string; data: Record<string, unknown> }; return m }
const balcony = async () => { const id = crypto.randomUUID(); await change(elena, { table: "place", id, add: true, set: { name: "Balcone sud", kind: "balcony", position: 1, rain: 1 } }); return id }

beforeEach(async () => {
  sent = []; answer = 201
  vi.spyOn(globalThis, "fetch").mockImplementation(async (to, init) => { sent.push(new Request(to as string, init)); return new Response(null, { status: answer }) })
  elena = await home(); phone = await browser("elena"); await register(elena, phone)
})
afterEach(() => { vi.restoreAllMocks() })

test("nothing to check, no message; the day after, one with the names", async () => {
  await weather(() => ({}))
  await plant("Basilico", 4, 5); await plant("Menta", 1, 5)
  await at("2027-04-13T16:30:00Z")
  expect(sent).toHaveLength(0)
  await at("2027-04-14T16:30:00Z")
  expect(sent).toHaveLength(1)
  expect(await said()).toMatchObject({ title: "1 pianta da controllare", body: "Basilico", app_badge: "1", data: { count: 1, tag: "day", plants: [ids.Basilico] } })
})

test("many plants: three names and how many more, and the number on the icon", async () => {
  for (const name of ["Salvia", "Menta", "Timo", "Basilico", "Ficus"]) await plant(name, null, null)
  await at("2027-04-13T16:30:00Z")
  const m = await said()
  expect(m).toMatchObject({ title: "5 piante da controllare", body: "Basilico, Ficus, Menta e altre 2", app_badge: "5" })
  expect(m.data).toMatchObject({ count: 5, all: "Tutte annaffiate", later: "Più tardi" })
  expect(m.data.plants).toHaveLength(5)
})

test("the feed goes with the water: a second line, only for plants of the list whose time it is", async () => {
  await weather(() => ({}))
  // known for two months: the food of the soil they came in is over
  const known = (name: string, kind: Answer["kind"] = "watered", days = 60) => change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids[name], kind, at: Date.now() - days * 86_400_000 } })
  await plant("Potos", 9, 5, { species: "Epipremnum aureum", type: "climber" }); await plant("Orchidea", 9, 5, { species: "Phalaenopsis", type: "orchid" }); await plant("Lavanda", 9, 5, { species: "Lavandula angustifolia", type: "mediterranean" })
  await plant("Ficus", 1, 5, { species: "Ficus elastica", type: "tropical" }); await plant("Monstera", 9, 5, { species: "Monstera deliciosa", type: "climber" }); await plant("Nuova", 9, 5, { species: "Monstera deliciosa", type: "climber" })
  for (const name of ["Potos", "Orchidea", "Lavanda", "Ficus", "Monstera"]) await known(name)
  await known("Monstera", "fed", 9)
  await at("2027-04-13T16:30:00Z")
  expect((await said()).body).toBe("Lavanda, Monstera, Nuova e altre 2\nDa concimare: Orchidea e Potos")
  // a pot that is unwell gets none, unless what it has is hunger
  await change(elena, ...([["Potos", "yellow.all.wet"], ["Orchidea", "yellow.old.feed"]] as const).map(([name, note]) => ({ table: "answer" as const, id: crypto.randomUUID(), add: true as const, set: { plant: ids[name], kind: "trouble", at: Date.now(), note } })))
  await env.DB.prepare("UPDATE told SET reminded = NULL").run()
  await at("2027-04-13T17:00:00Z")
  expect((await said()).body).toMatch(/\nDa concimare: Orchidea$/)
  // nor one that is well again of something else, while that lasts
  await change(elena, ...(["trouble", "better"] as const).map((kind, i) => ({ table: "answer" as const, id: crypto.randomUUID(), add: true as const, set: { plant: ids.Potos, kind, at: Date.now() + i, note: kind === "trouble" ? "gnats.gnats" : "gnats" } })))
  await env.DB.prepare("UPDATE told SET reminded = NULL").run()
  await at("2027-04-13T17:30:00Z")
  expect((await said()).body).toMatch(/\nDa concimare: Orchidea$/)
  // in winter it is of no use
  await env.DB.prepare("UPDATE told SET reminded = NULL").run()
  await at("2027-12-13T17:30:00Z")
  expect((await said()).body).not.toContain("concimare")
})

test("the evening before a holiday speaks of water alone", async () => {
  await weather(() => ({}))
  await plant("Potos", 9, 5, { species: "Epipremnum aureum", type: "climber" })
  await change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids.Potos, kind: "watered", at: Date.now() - 60 * 86_400_000 } })
  await env.DB.prepare("UPDATE home SET away_from = '2027-04-14', away_to = '2027-04-20'").run()
  await at("2027-04-13T16:30:00Z")
  const { body } = await said()
  expect(body).toContain("Potos")
  expect(body).not.toContain("concimare")
})

test("a hot spell makes a plant due though nobody opened the app; for one inside it changes nothing", async () => {
  const place = await balcony()
  await plant("Basilico", 3, 6, { place }); await plant("Potos", 3, 6)
  await weather((n) => (n >= -2 ? { et0: 7 } : {}))
  await at("2027-04-13T16:30:00Z")
  expect((await said()).body).toBe("Basilico")
})

test("rain has watered it: no message", async () => {
  const place = await balcony()
  await plant("Basilico", 6, 5, { place })
  await weather((n) => (n === -2 ? { rain: 20 } : {}))
  await at("2027-04-13T16:30:00Z")
  expect(sent).toHaveLength(0)
})

test("answered today, or taken away, it is not in it; a watering taken back does not count", async () => {
  await plant("Ficus", null, null); await plant("Menta", null, null); await plant("Salvia", 0, 5); await plant("Timo", 0, 5); await plant("Alloro", null, null); await plant("Edera", 9, 5)
  await change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids.Edera, kind: "moist", at: Date.now() } }, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids.Ficus, kind: "moist", at: Date.now() } }, { table: "plant", id: ids.Menta!, set: { removed: 1 } })
  await env.DB.prepare("UPDATE answer SET undone = 1 WHERE plant = ?").bind(ids.Timo).run()
  await at("2027-04-13T16:30:00Z")
  expect((await said()).body).toBe("Alloro e Timo")
})

test("found moist, it waits for the day that goes with it, counted from the last water", async () => {
  await weather(() => ({}))
  await plant("Potos", 6, 9)
  await change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids.Potos, kind: "moist", at: Date.now() - 86_400_000 } }, { table: "plant", id: ids.Potos!, set: { ask: 5, still: 9 } })
  await at("2027-04-14T16:30:00Z")
  expect(sent).toHaveLength(0)
  await at("2027-04-16T16:30:00Z")
  expect((await said()).body).toBe("Potos")
})

test("answered by a phone that did not say when to ask again: the common base stands in", async () => {
  await weather(() => ({}))
  await plant("Potos", 1, null)
  await at("2027-04-13T16:30:00Z")
  expect(sent).toHaveLength(0)
  await at("2027-04-23T16:30:00Z")
  expect((await said()).body).toBe("Potos")
})

test("'All watered' from the message is an answer of that person", async () => {
  await plant("Ficus", null, null); await plant("Menta", null, null)
  const bruno = await person(elena), at = Date.now()
  await change(bruno, ...[ids.Ficus!, ids.Menta!].map((plant) => ({ table: "answer" as const, id: crypto.randomUUID(), add: true as const, set: { plant, kind: "all", at } })))
  expect((await env.DB.prepare("SELECT m.name, a.kind FROM answer a JOIN member m ON m.id = a.member").all()).results).toEqual([{ name: "Bruno", kind: "all" }, { name: "Bruno", kind: "all" }])
})

const later = (cookie = elena) => post("/api/push/later", { endpoint: phone.subscription.endpoint }, cookie)
test("'Later' sends it again after two hours, only on that phone and only if still needed", async () => {
  await plant("Ficus", null, null); await plant("Menta", null, null)
  await register(await second(elena), await browser("other"))
  await at("2027-04-13T16:30:00Z")
  expect(sent).toHaveLength(2)
  vi.setSystemTime(new Date("2027-04-13T16:41:00Z"))
  expect((await later()).status).toBe(200)
  await change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids.Menta, kind: "all", at: Date.now() } })
  await at("2027-04-13T18:30:00Z")
  expect(sent).toHaveLength(2)
  await at("2027-04-13T19:00:00Z")
  expect(sent.slice(2).map((r) => r.url)).toEqual(["https://push.example/elena"])
  expect((await said()).body).toBe("Ficus")
  await at("2027-04-13T19:30:00Z")
  expect(sent).toHaveLength(3)
  vi.setSystemTime(new Date("2027-04-13T19:31:00Z")); await later()
  await change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids.Ficus, kind: "all", at: Date.now() } })
  await at("2027-04-13T21:30:00Z")
  expect(sent).toHaveLength(3)
})

test("'Later' in the evening: at half past eleven at most, never the next day; and only for one's own phone", async () => {
  await plant("Ficus", null, null)
  await env.DB.prepare("UPDATE member SET remind_at = '22:30'").run()
  await at("2027-04-13T20:30:00Z")
  expect(sent).toHaveLength(1)
  await at("2027-04-13T21:00:00Z")
  await later()
  await at("2027-04-13T21:30:00Z")
  expect(sent).toHaveLength(2)
  vi.setSystemTime(new Date("2027-04-13T21:40:00Z")); await later()
  await at("2027-04-13T22:00:00Z"); await at("2027-04-14T00:00:00Z")
  expect(sent).toHaveLength(2)
  // the run of half past eleven did not come: after midnight it is too late
  await at("2027-04-14T20:30:00Z"); await later()
  await at("2027-04-14T22:00:00Z")
  expect(sent).toHaveLength(3)
  await at("2027-04-15T20:30:00Z"); await later(await person(elena))
  await at("2027-04-15T21:30:00Z")
  expect(sent).toHaveLength(4)
})

test("'Later' after midnight, on the message of the evening before: nobody is woken, and the day has its own", async () => {
  await plant("Ficus", null, null)
  await at("2027-04-13T16:30:00Z")
  vi.setSystemTime(new Date("2027-04-13T22:10:00Z"))
  expect((await later()).status).toBe(200)
  for (const time of ["00:00", "00:30", "03:00", "08:00"]) await at(`2027-04-14T${time}:00Z`)
  expect(sent).toHaveLength(1)
  await at("2027-04-14T16:30:00Z")
  expect(sent).toHaveLength(2)
})

test("cold to come: in the afternoon, the plants outside that cannot stand it, once for the whole spell", async () => {
  const place = await balcony()
  await plant("Basilico", 0, 9, { place, type: "tropical" }); await plant("Potos", 0, 9, { type: "tropical" })
  await weather((n) => (n >= 1 && n <= 3 ? { tmin: 1.2 } : n === 5 ? { tmin: 0 } : {}))
  await at("2027-04-13T12:30:00Z")
  expect(sent).toHaveLength(0)
  await at("2027-04-13T13:00:00Z")
  expect(sent).toHaveLength(1)
  const m = await said()
  expect(m).toMatchObject({ body: "Porta dentro o copri: Basilico", data: { tag: "weather" } })
  expect(m.title.replace(/\s/g, "")).toBe("Stanotte1°C")
  // the number on the icon is of the plants to check, and there is nothing to answer
  expect(m.app_badge).toBeUndefined()
  expect(m.data.plants).toBeUndefined()
  for (const day of ["13T13:30", "14T13:00", "15T13:00"]) await at(`2027-04-${day}:00Z`)
  expect(sent).toHaveLength(1)
  // a mild night between: another spell
  await at("2027-04-17T13:00:00Z")
  expect(sent).toHaveLength(2)
})

test("the forecast gets worse after the message: only the plant that was not in it", async () => {
  const place = await balcony()
  await plant("Basilico", 0, 9, { place, type: "tropical" }); await plant("Alloro", 0, 9, { place, type: "mediterranean" })
  await weather((n) => (n === 1 ? { tmin: 6 } : {}))
  await at("2027-04-13T13:00:00Z")
  expect((await said()).body).toBe("Porta dentro o copri: Basilico")
  await weather((n) => (n === 1 ? { tmin: -8 } : {}))
  await at("2027-04-13T16:00:00Z")
  expect(sent).toHaveLength(2)
  expect((await said()).body).toBe("Porta dentro o copri: Alloro")
})

test("already brought in, or not wanted: no message of cold", async () => {
  const place = await balcony(), bruno = await person(elena)
  await register(bruno, await browser("bruno"))
  await env.DB.prepare("UPDATE member SET cold = 0 WHERE name = 'Bruno'").run()
  await plant("Basilico", 0, 9, { place, type: "tropical" }); await plant("Ficus", 0, 9, { place, type: "tropical" })
  await change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids.Ficus, kind: "seen", at: Date.now() } })
  await weather((n) => (n >= 1 ? { tmin: 1 } : {}))
  await at("2027-04-13T13:00:00Z")
  expect(sent.map((r) => r.url)).toEqual(["https://push.example/elena"])
  expect((await said()).body).toBe("Porta dentro o copri: Basilico")
})

test("seen to for the hail is not brought in from the cold", async () => {
  await weather((n) => (n === 0 || n === 1 ? { tmin: -2 } : {}))
  await plant("Basilico", 1, 5, { type: "herb", place: await balcony() })
  await change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids.Basilico, kind: "seen", note: "hail", at: Date.now() } })
  await at("2027-04-13T13:00:00Z")
  expect((await said()).body).toBe("Porta dentro o copri: Basilico")
})

test("strong heat tomorrow, once for the spell, and only with plants outside", async () => {
  await weather((n) => (n >= 1 && n <= 4 ? { tmax: 37 } : {}))
  await plant("Potos", 0, 9)
  await at("2027-04-13T13:00:00Z")
  expect(sent).toHaveLength(0)
  await plant("Basilico", 0, 9, { place: await balcony() })
  await at("2027-04-13T13:30:00Z")
  expect((await said()).title.replace(/\s/g, "")).toBe("Domani37°C")
  await at("2027-04-14T13:00:00Z")
  expect(sent).toHaveLength(1)
})

test("a warning that did not get through is tried again, only there", async () => {
  await plant("Basilico", 0, 9, { place: await balcony(), type: "tropical" })
  await weather((n) => (n === 1 ? { tmin: 1 } : {}))
  answer = 500
  await at("2027-04-13T13:00:00Z")
  answer = 201
  await at("2027-04-13T13:30:00Z"); await at("2027-04-13T14:00:00Z")
  expect(sent).toHaveLength(2)
})

test("frost of tomorrow at nine is said this afternoon", async () => {
  await plant("Basilico", 0, 9, { place: await balcony(), type: "tropical" })
  await weather((n) => (n === 1 ? { tmin: -1 } : {})); await hours((d, h) => (d === 1 && h === 9 ? { t: -1 } : {}))
  await at("2027-04-13T12:30:00Z")
  expect(sent).toHaveLength(0)
  await at("2027-04-13T13:00:00Z"); await at("2027-04-13T13:30:00Z")
  expect(sent).toHaveLength(1)
  const m = await said()
  expect([m.title.replace(/\s/g, ""), m.body]).toEqual(["Domani-1°C", "Porta dentro o copri: Basilico"])
})

test("hail this evening: one message from eight on, none at night", async () => {
  await plant("Basilico", 0, 9, { place: await balcony() })
  await weather(() => ({})); await hours((d, h) => (d === 0 && h >= 18 && h < 20 ? { code: 96 } : {}))
  await at("2027-04-13T05:30:00Z")
  expect(sent).toHaveLength(0)
  for (const time of ["06:00", "06:30", "09:00", "15:00"]) await at(`2027-04-13T${time}:00Z`)
  expect(sent).toHaveLength(1)
  expect(await said()).toMatchObject({ title: "Stasera forse grandina", body: "Porta al riparo o copri: Basilico", data: { tag: "hail" } })
})

test("what is found out at the last run of the evening leaves whole: the next would be at night", async () => {
  await weather((d) => (d === 1 ? { tmin: -2 } : {})); await plant("Basilico", 1, 5, { place: await balcony() })
  await at("2027-04-13T20:00:00Z"); sent = []
  // 22:30: frost and wind, of which nobody had heard
  await hours((d, h) => (d === 1 && h === 5 ? { t: -2, gust: 80 } : {})); await env.DB.batch([env.DB.prepare("DELETE FROM warning"), env.DB.prepare("UPDATE told SET warned = NULL")])
  await at("2027-04-13T20:30:00Z")
  const told = await Promise.all(sent.map(async (_, i) => (await said(i)).data.tag))
  expect(told.sort()).toEqual(["weather", "wind"])
  await at("2027-04-13T21:00:00Z")
  expect(sent).toHaveLength(2)
  // one that does not get through does not hold back the other
  await env.DB.batch([env.DB.prepare("DELETE FROM warning"), env.DB.prepare("UPDATE told SET warned = NULL")]); sent = []
  vi.mocked(fetch).mockImplementationOnce(async () => new Response(null, { status: 500 }))
  await at("2027-04-13T20:30:00Z")
  expect(await Promise.all(sent.map(async (_, i) => (await said(i)).data.tag))).toEqual(["wind"])
})

test("a morning without hail to come does not read what the home has", async () => {
  await weather(() => ({})); await plant("Basilico", 1, 5, { place: await balcony() })
  const prepare = vi.spyOn(env.DB, "prepare"), reads = async (when: string) => { prepare.mockClear(); await at(when); return prepare.mock.calls.filter(([sql]) => sql.startsWith("SELECT * FROM plant")).length }
  // the wind is not said before three
  await hours((_, h) => (h === 10 ? { gust: 90 } : {}))
  expect(await reads("2027-04-13T06:00:00Z")).toBe(0)
  await hours((_, h) => (h === 17 ? { code: 96 } : {}))
  expect(await reads("2027-04-13T06:30:00Z")).toBeGreaterThan(0)
  expect(sent).toHaveLength(1)
})

test("what the forecast finds out at night waits for the morning", async () => {
  await plant("Basilico", 0, 9, { place: await balcony(), type: "tropical" })
  await weather((n) => (n === 1 ? { tmin: -1 } : {})); await hours((d, h) => (d === 1 && h >= 2 && h < 10 ? { t: -1, code: 99, gust: 90 } : {}))
  for (const time of ["13T21:00", "13T21:30", "14T00:00", "14T05:30"]) await at(`2027-04-${time}:00Z`)
  expect(sent).toHaveLength(0)
  await at("2027-04-14T06:00:00Z")
  expect((await said()).title).toBe("Adesso forse grandina")
})

test("wind of the next day from three on, once for the whole storm", async () => {
  await plant("Basilico", 0, 9, { place: await balcony() })
  await weather(() => ({})); await hours((d, h) => ((d === 1 && h >= 10) || (d === 2 && h < 12) ? { gust: 70 } : {}))
  await at("2027-04-13T12:30:00Z")
  expect(sent).toHaveLength(0)
  for (const time of ["13T13:00", "13T13:30", "14T13:00", "14T20:00"]) await at(`2027-04-${time}:00Z`)
  expect(sent).toHaveLength(1)
  const m = await said()
  expect([m.title.replace(/\s/g, " "), m.body]).toEqual(["Domani vento a 70 km/h", "Metti al riparo i vasi alti e quelli appesi"])
})

test("already done: no message of hail or wind", async () => {
  await plant("Basilico", 0, 9, { place: await balcony() })
  await weather(() => ({})); await hours((d, h) => (d === 0 && h >= 18 ? { code: 96, gust: 80 } : {}))
  await at("2027-04-13T05:30:00Z")
  for (const note of ["hail", "wind"]) await change(elena, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant: ids.Basilico, kind: "seen", note, at: Date.now() } })
  for (const time of ["06:00", "13:00", "15:00"]) await at(`2027-04-13T${time}:00Z`)
  expect(sent).toHaveLength(0)
})

test("hail that the forecast finds out later does not take the turn of the wind", async () => {
  await plant("Basilico", 0, 9, { place: await balcony() })
  await weather(() => ({})); await hours((d, h) => (d === 1 && h >= 10 && h < 14 ? { gust: 80 } : {}))
  answer = 500; await at("2027-04-13T13:00:00Z"); answer = 201; sent.length = 0
  await hours((d, h) => (d === 0 && h >= 20 ? { code: 96 } : d === 1 && h >= 10 && h < 14 ? { gust: 80 } : {}))
  for (const time of ["13:30", "14:00", "14:30"]) await at(`2027-04-13T${time}:00Z`)
  expect((await Promise.all(sent.map((_, n) => said(n)))).map((m) => m.data.tag).sort()).toEqual(["hail", "wind"])
})

test("several at once: one message in a run, the gravest first, and each once", async () => {
  await plant("Basilico", 0, 9, { place: await balcony(), type: "tropical" })
  await weather((n) => (n === 1 ? { tmin: -2, tmax: 36 } : {})); await hours((d, h) => (d === 0 && h >= 20 ? { t: -2, code: 96, gust: 80 } : {}))
  const titles: string[] = [], tags: unknown[] = []
  for (const time of ["13:00", "13:30", "14:00", "14:30", "15:00"]) { const before = sent.length; await at(`2027-04-13T${time}:00Z`); expect(sent.length - before).toBeLessThan(2); if (sent.length > before) { const m = await said(); titles.push(m.title.replace(/\s/g, " ")); tags.push(m.data.tag) } }
  expect(titles).toEqual(["Stasera -2 °C", "Stasera forse grandina", "Stasera vento a 80 km/h", "Domani 36 °C"])
  // the phone keeps one of each: a lesser one does not take the place of a graver one
  expect(new Set(tags).size).toBe(4)
})
