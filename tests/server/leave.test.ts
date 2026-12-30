// Out of a family: leaving it, putting it in the bin, taking it back, and what is left a week later.
import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { beforeEach, expect, test, vi } from "vitest"
import worker from "../../server/index.ts"
import type { Account } from "../../shared/types.ts"
import { call } from "./call.ts"
import { fill, idOf, kept } from "./full.ts"
import { DAY, family, home, invite, me, MINUTE, of, person, post } from "./people.ts"

const said = async (r: Response | Promise<Response>) => { const is = await r; return [is.status, (await is.json<{ error?: string }>()).error] }
const account = async (cookie: string, at?: string) => (await me(cookie, at)) as Account
const names = async (cookie: string) => (await account(cookie)).families.map((f) => [f.name, f.removed > 0])
const leave = (cookie: string, at?: string) => post("/api/leave-family", {}, cookie, of(at))
const remove = (cookie: string, at?: string) => call("/api/family", { method: "DELETE", headers: { cookie, ...of(at) } })
const back = (cookie: string, id: string) => post("/api/family/back", { id }, cookie)
const inside = async (at: string) => (await env.DB.prepare("SELECT p.name FROM member m JOIN person p ON p.id = m.id WHERE m.home = ? AND m.removed = 0 ORDER BY 1").bind(at).all<{ name: string }>()).results.map((r) => r.name)
const has = async (table: string, where = "true") => (await env.DB.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${where}`).first<{ n: number }>())!.n
async function run(at: number): Promise<void> { vi.setSystemTime(at); await worker.scheduled(createScheduledController({ scheduledTime: new Date(at), cron: "*/30 * * * *" }), env) }

let elena: string, bruno: string, nonni: string
beforeEach(async () => {
  vi.stubGlobal("fetch", () => Promise.resolve(Response.json({ results: [] })))
  elena = await home(); bruno = await person(elena); nonni = await family(elena, "Nonni", { people: [await idOf(bruno)], first: "Casa nostra" })
  return () => { vi.unstubAllGlobals() }
})

test("whoever leaves a family is out of that one, and stays in the others", async () => {
  expect((await leave(bruno, nonni)).status).toBe(200)
  expect(await inside(nonni)).toEqual(["Elena"])
  expect(await said(call("/api/family", { headers: { cookie: bruno, ...of(nonni) } }))).toEqual([403, "not-in-family"])
  expect(await names(bruno)).toEqual([["Casa nostra", false]])
})

test("the last adult stays: nobody could look after it any more", async () => {
  await person(elena, "Paolo", "young", nonni)
  expect((await leave(elena, nonni)).status).toBe(200)
  expect(await said(leave(bruno, nonni))).toEqual([409, "last-adult"])
  expect(await inside(nonni)).toEqual(["Bruno", "Paolo"])
  // nor both at once
  expect((await Promise.all([leave(elena), leave(bruno)])).map((r) => r.status).sort()).toEqual([200, 409])
})

test("a young person may leave, and with the last family every phone of theirs is out", async () => {
  const paolo = await person(elena, "Paolo", "young", nonni)
  await post("/api/pin", {}, paolo)
  expect((await leave(paolo, nonni)).status).toBe(200)
  expect((await call("/api/me", { headers: { cookie: paolo } })).status).toBe(401)
  expect(await has("pin")).toBe(0)
  expect(await said(leave(""))).toEqual([401, "signed-out"])
})

test("in the bin a family is closed to everyone, and only its adults know that it is there", async () => {
  const paolo = await person(elena, "Paolo", "young", nonni), token = await invite(elena, "Marta", "adult", nonni)
  expect(await said(remove(paolo, nonni))).toEqual([403, "adults-only"])
  expect((await remove(bruno, nonni)).status).toBe(200)
  for (const who of [elena, bruno, paolo]) expect(await said(call("/api/family", { headers: { cookie: who, ...of(nonni) } }))).toEqual([403, "not-in-family"])
  expect(await names(elena)).toEqual([["Casa nostra", false], ["Nonni", true]])
  // he has no other, and is still who he is
  expect(await account(paolo)).toMatchObject({ name: "Paolo", home: null, role: null, families: [] })
  expect(await said(call(`/api/invite/${token}`))).toEqual([404, "invite-unknown"])
  expect(await said(remove(bruno, nonni))).toEqual([403, "not-in-family"])
})

test("the phone of a young person hears that theirs is only closed, so that it keeps what waits for it", async () => {
  const paolo = await person(elena, "Paolo", "young", nonni), start = Date.now(), closed = async (cookie: string, at?: string) => (await account(cookie, at)).closed
  expect(await closed(paolo)).toEqual([])
  await remove(bruno, nonni)
  // its number and nothing else; an adult finds it among theirs
  expect(await closed(paolo)).toEqual([nonni])
  expect(JSON.stringify(await account(paolo))).not.toContain("Nonni")
  expect([await closed(elena), await closed(bruno)]).toEqual([[], []])
  // also for whoever has another one open, where they are an adult
  const sua = await family(paolo, "Mare")
  expect([await closed(paolo, sua), await names(paolo)]).toEqual([[nonni], [["Mare", false]]])
  await back(elena, nonni)
  expect(await closed(paolo)).toEqual([])
  await remove(elena, nonni)
  vi.setSystemTime(start + 7 * DAY)
  expect(await closed(paolo)).toEqual([])
})

test("an adult of it takes it back as it was, also with no other family", async () => {
  const anna = await person(elena, "Anna", "adult", nonni), paolo = await person(elena, "Paolo", "young", nonni), carla = await person(elena, "Carla")
  await fill(anna, nonni, "Theirs", 1)
  const rest = async () => JSON.stringify((await kept(nonni, await idOf(anna)) as unknown[]).filter((r) => (r as [string])[0] !== "home")), before = await rest()
  await remove(anna, nonni)
  expect(await account(anna)).toMatchObject({ home: null, families: [{ id: nonni, name: "Nonni", role: "adult" }] })
  expect(await said(back(paolo, nonni))).toEqual([404, "unknown"])
  expect(await said(back(carla, nonni))).toEqual([404, "unknown"])
  expect(await said(back("", nonni))).toEqual([401, "signed-out"])
  expect((await back(anna, nonni)).status).toBe(200)
  expect(await rest()).toBe(before)
  expect(await account(anna, nonni)).toMatchObject({ home: nonni, families: [{ removed: 0 }] })
  // there is nothing to take back now
  expect(await said(back(anna, nonni))).toEqual([404, "unknown"])
})

test("a week later nothing of it is left, nor of who was only there; the others stay as they are", async () => {
  const anna = await person(elena, "Anna", "adult", nonni), theirs = await fill(anna, nonni, "Theirs", 1), ours = await fill(elena, undefined, "Ours", 2)
  const mine = async () => { const all = await names(elena); return [await kept("home", ours.member) as [string, unknown][], all] as const }, start = Date.now()
  await remove(anna, nonni)
  await run(start + 7 * DAY - 31 * MINUTE)
  expect([await has("plant", `home = '${nonni}'`), await has("person", "name = 'Anna'")]).toEqual([2, 1])
  await env.DB.prepare("UPDATE home SET lat = NULL").run()
  const [before] = await mine()
  await run(start + 7 * DAY + MINUTE)
  expect(await kept(nonni, theirs.member)).toEqual([...["member", "place", "plant", "answer", "invite", "told", "weather", "warning", "home", "person", "session", "pin", "passkey", "push", "portrait"].map((t) => [t, []]), []])
  const [after, all] = await mine()
  // but for the plant in the bin, whose own week is over too
  expect(after.filter((row, i) => JSON.stringify(row) !== JSON.stringify(before[i])).map(([t]) => t)).toEqual(["plant"])
  expect(all).toEqual([["Casa nostra", false]])
  expect((await call("/api/me", { headers: { cookie: anna } })).status).toBe(401)
  expect(await inside("home")).toEqual(["Bruno", "Elena"])
})

/** Every table that says of which family a row is, in both databases, and how many it has of this one. */
async function rowsOf(at: string): Promise<[string, number][]> {
  const all: [string, number][] = []
  for (const db of [env.DB, env.PHOTOS]) {
    const { results } = await db.prepare("SELECT t.name FROM sqlite_master t WHERE t.type = 'table' AND EXISTS (SELECT 1 FROM pragma_table_info(t.name) WHERE name = 'home') ORDER BY 1").all<{ name: string }>()
    for (const { name } of results) all.push([name, (await db.prepare(`SELECT count(*) AS n FROM ${name} WHERE home = ?`).bind(at).first<{ n: number }>())!.n])
  }
  return all
}
test("every table that says of which family a row is gets emptied, also one added later", async () => {
  const anna = await person(elena, "Anna", "adult", nonni)
  await fill(anna, nonni, "Theirs", 1)
  // a new table: put something of it in full.ts
  const before = await rowsOf(nonni)
  expect(before.filter(([, n]) => !n)).toEqual([])
  await remove(anna, nonni); await run(Date.now() + 8 * DAY)
  expect(await rowsOf(nonni)).toEqual(before.map(([name]) => [name, 0]))
})

test("once its week is over nobody takes a family back, also before anything of it is deleted", async () => {
  const start = Date.now(), shown = async () => (await names(elena)).length
  await remove(bruno, nonni)
  vi.setSystemTime(start + 7 * DAY - MINUTE)
  expect(await shown()).toBe(2)
  // the last moment: from the next one on, the half-hourly run may have begun to delete its photos
  vi.setSystemTime(start + 7 * DAY)
  expect(await shown()).toBe(1)
  expect(await said(back(bruno, nonni))).toEqual([404, "unknown"])
  expect(await has("home", `id = '${nonni}' AND removed > 0`)).toBe(1)
})

test("a family that cannot be deleted stops neither the others nor what comes after", async () => {
  const mare = await family(elena, "Mare"), start = Date.now(), asked: string[] = []
  vi.stubGlobal("fetch", (to: string) => { asked.push(to); return Promise.resolve(Response.json({})) })
  await env.DB.batch([
    env.DB.prepare(`CREATE TRIGGER stuck BEFORE DELETE ON home WHEN old.id = '${nonni}' BEGIN SELECT RAISE(ABORT, 'stuck'); END`),
    // whether a newer Potsy is out comes last in the run
    env.DB.prepare("UPDATE home SET newest_at = NULL"),
  ])
  await remove(elena, nonni); await remove(elena, mare)
  await run(start + 8 * DAY)
  expect([await has("home", `id = '${mare}'`), await has("home", `id = '${nonni}'`), asked.length]).toEqual([0, 1, 1])
})

test("nor does a family whose plants cannot leave the bin", async () => {
  const mare = await family(elena, "Mare"), start = Date.now(), at = (h: string) => `INSERT INTO plant (id, home, rev, name, pot, removed) VALUES ('of ${h}', '${h}', 1, 'Aloe', 'small', ${start})`
  await env.DB.batch([env.DB.prepare(at(nonni)), env.DB.prepare(at(mare)), env.DB.prepare(`CREATE TRIGGER stuck BEFORE UPDATE ON plant WHEN old.home = '${nonni}' BEGIN SELECT RAISE(ABORT, 'stuck'); END`)])
  await run(start + 8 * DAY)
  expect(await has("plant", "removed = 1")).toBe(1)
  // the run went on to the end of what it does for all
  expect(await has("plant", `home = '${nonni}' AND removed > 1`)).toBe(1)
})
