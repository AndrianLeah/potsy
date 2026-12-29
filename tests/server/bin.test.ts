import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { beforeEach, expect, test, vi } from "vitest"
import worker from "../../server/index.ts"
import type { Exchange } from "../../shared/types.ts"
import { call } from "./call.ts"
import { DAY, home, MINUTE, person, post } from "./people.ts"

const NOW = Date.parse("2027-04-13T10:00:00Z"), uuid = () => crypto.randomUUID()
let elena: string
beforeEach(async () => { vi.setSystemTime(NOW); elena = await home() })

const add = (table: string, set: object, id = uuid()) => ({ table, id, add: true, set }), edit = (id: string, set: object) => ({ table: "plant", id, set })
const sync = async (cookie: string, since = 0, changes: object[] = []) => (await (await post("/api/sync", { since, changes }, cookie)).json()) as Exchange
const empty = (cookie: string, plants: unknown) => call("/api/bin", { method: "DELETE", body: JSON.stringify({ plants }), headers: { "content-type": "application/json", cookie } })
async function run(when: number): Promise<void> { vi.setSystemTime(when); await worker.scheduled(createScheduledController({ scheduledTime: new Date(when), cron: "*/30 * * * *" }), env) }
async function photo(plant: string): Promise<string> {
  const id = uuid(), form = new FormData(), jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 1])])
  form.set("plant", plant); form.set("at", String(NOW)); form.set("small", jpeg); form.set("full", jpeg)
  expect((await call(`/api/photo/${id}`, { method: "PUT", body: form, headers: { cookie: elena } })).status).toBe(200)
  return id
}
const photos = async () => (await env.PHOTOS.prepare("SELECT plant FROM photo ORDER BY plant").all<{ plant: string }>()).results.map((p) => p.plant)
/** Two plants with two answers each and a photo, which is one more; the first goes to the bin. */
async function two(): Promise<[string, string]> {
  const ids: [string, string] = [uuid(), uuid()]
  for (const id of ids) { await sync(elena, 0, [add("plant", { name: `Menta ${id.slice(0, 4)}`, pot: "small", species: "Mentha spicata", type: "herb", amount: "2 file" }, id), add("answer", { plant: id, kind: "watered", at: NOW - DAY }), add("answer", { plant: id, kind: "moist", at: NOW - 2 * DAY })]); await sync(elena, 0, [edit(id, { photo: await photo(id) })]) }
  await sync(elena, 0, [edit(ids[0], { removed: NOW - 5 * DAY, ended: NOW - 6 * DAY })])
  return ids
}

test("in the bin nothing is lost for a week, by the server's clock, and it comes back whole", async () => {
  const [id] = await two(), before = await sync(elena)
  expect(before.rows.plant.find((p) => p.id === id)).toMatchObject({ removed: NOW, name: `Menta ${id.slice(0, 4)}` })
  // someone else removes it too: the week does not start again
  vi.setSystemTime(NOW + DAY)
  await sync(elena, 0, [edit(id, { removed: 5 })])
  expect((await sync(elena)).rows.plant.find((p) => p.id === id)!.removed).toBe(NOW)
  await run(NOW + 7 * DAY - 30 * MINUTE)
  expect((await photos()).sort()).toHaveLength(2)
  await sync(elena, 0, [edit(id, { removed: 0 })])
  await run(NOW + 8 * DAY)
  const after = await sync(elena)
  expect(after.rows.plant.map(({ rev: _, ...p }) => p)).toEqual(before.rows.plant.map(({ rev: _, ...p }) => ({ ...p, removed: 0 })))
  expect(after.rows.answer).toHaveLength(6)
})

test("after a week nothing of it is left but that it is gone, and the other plant keeps everything", async () => {
  const [id, other] = await two(), { rev } = await sync(elena)
  await run(NOW + 7 * DAY)
  const news = await sync(elena, rev)
  expect(news.rows.plant).toEqual([{ id, rev: expect.any(Number), name: "", type: null, species: null, wild: null, place: null, near: null, pot: expect.any(String), photo: null, ask: null, still: null, amount: null, ended: null, removed: 1 }])
  expect((await sync(elena)).rows.answer.map((a) => a.plant)).toEqual([other, other, other])
  expect(await photos()).toEqual([other])
  // once is enough
  await run(NOW + 7 * DAY + 30 * MINUTE)
  expect((await sync(elena, news.rev)).rows.plant).toEqual([])
})

test("emptied by hand it is gone at once: only by an adult, and only what they saw in it", async () => {
  const [id, other] = await two(), paolo = await person(elena, "Paolo", "young")
  expect((await empty(paolo, [id])).status).toBe(403)
  expect((await empty("", [id])).status).toBe(401)
  for (const broken of [undefined, "x", ["x"], [7]]) expect((await empty(elena, broken)).status).toBe(400)
  // the second is at home, and stays there even if it is named
  expect((await empty(elena, [id, other])).status).toBe(200)
  const { rows } = await sync(elena)
  expect(rows.plant.map((p) => [p.id, p.removed]).sort()).toEqual([[id, 1], [other, 0]].sort())
  expect([rows.answer.length, await photos()]).toEqual([3, [other]])

  await sync(elena, 0, [edit(other, { removed: 1 })])
  await empty(elena, [])
  expect((await sync(elena)).rows.plant.find((p) => p.id === other)!.removed).toBe(NOW)
})

test("what arrives late for a plant that is gone leaves nothing behind", async () => {
  const [id] = await two(), { rev } = await sync(elena)
  await empty(elena, [id])
  const late = await sync(elena, rev, [add("answer", { plant: id, kind: "watered", at: NOW }), edit(id, { name: "Menta" }), edit(id, { removed: 0 }), add("plant", { name: "Menta", pot: "small" }, id)])
  expect(late.refused).toEqual([])
  expect(late.rows.plant).toMatchObject([{ id, name: "", removed: 1 }])
  expect(late.rows.answer).toEqual([])
  expect((await (await post("/api/changes", { changes: [add("answer", { plant: id, kind: "watered", at: NOW })] }, elena)).json())).toEqual({ refused: [] })
  await photo(id)
  await run(NOW + 30 * MINUTE)
  expect((await sync(elena)).rows.answer).toHaveLength(3)
  expect(await photos()).toHaveLength(1)
})

test("removed while an update is on its way, by the server of before: it gets its week too", async () => {
  const [, other] = await two()
  // all it knew was yes or no
  await env.DB.prepare("UPDATE plant SET removed = 1 WHERE id = ?").bind(other).run()
  await run(NOW + 30 * MINUTE)
  const { rows } = await sync(elena)
  expect(rows.plant.find((p) => p.id === other)).toMatchObject({ removed: NOW + 30 * MINUTE, species: "Mentha spicata" })
  expect([rows.answer.filter((a) => a.plant === other).length, (await photos()).includes(other)]).toEqual([3, true])
  // put back before anything ran
  await env.DB.prepare("UPDATE plant SET removed = 1 WHERE id = ?").bind(other).run()
  expect((await sync(elena, 0, [edit(other, { removed: 0 })])).rows.plant.find((p) => p.id === other)!.removed).toBe(0)
})
