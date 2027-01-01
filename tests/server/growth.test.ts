// The photos of each plant through time: listed among its answers, and one taken away is gone for good.
import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { beforeEach, expect, test, vi } from "vitest"
import worker from "../../server/index.ts"
import type { Exchange } from "../../shared/types.ts"
import { call } from "./call.ts"
import { DAY, home, me, MINUTE, person, post } from "./people.ts"

const NOW = Date.parse("2027-04-13T10:00:00Z"), uuid = () => crypto.randomUUID()
let elena: string, plant: string
const add = (table: string, set: object, id = uuid()) => ({ table, id, add: true, set }), undo = (id: string, undone = 1) => ({ table: "answer", id, set: { undone } })
const sync = async (cookie: string, since = 0, ...changes: object[]) => (await (await post("/api/sync", { since, changes }, cookie)).json()) as Exchange
const run = async (at: number) => { vi.setSystemTime(at); await worker.scheduled(createScheduledController({ scheduledTime: new Date(at), cron: "*/30 * * * *" }), env) }
async function put(cookie: string, id: string, at: number, of = plant): Promise<number> {
  const form = new FormData(), jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 1])])
  form.set("plant", of); form.set("at", String(at)); form.set("small", jpeg); form.set("full", jpeg)
  return (await call(`/api/photo/${id}`, { method: "PUT", body: form, headers: { cookie } })).status
}
const kept = async () => (await env.PHOTOS.prepare("SELECT id FROM photo ORDER BY at").all<{ id: string }>()).results.map((p) => p.id)
const shot = (id: string, at: number) => add("answer", { plant, kind: "photo", at }, id)
beforeEach(async () => { vi.setSystemTime(NOW); elena = await home(); plant = uuid(); await sync(elena, 0, add("plant", { name: "Menta", pot: "small" }, plant)) })

test("a photo is listed once, whether the phone says it or only sends it", async () => {
  const mine = uuid(), old = uuid(), bruno = await person(elena), { id: who } = (await me(bruno)) as { id: string }
  await sync(elena, 0, shot(mine, NOW - DAY)); expect(await put(elena, mine, NOW - DAY)).toBe(200)
  const { rev } = await sync(elena)
  // sent again: nothing new for anyone
  await put(elena, mine, NOW - DAY); expect((await sync(elena, rev)).rev).toBe(rev)
  // by a phone that does not know the list yet
  await put(bruno, old, NOW + 5 * DAY)
  const news = await sync(elena, rev)
  expect(news.rows.answer).toEqual([{ id: old, rev: rev + 1, plant, member: who, kind: "photo", at: NOW, undone: 0, note: null }])
  expect((await sync(elena)).rows.answer).toHaveLength(2)
})

test("those kept before the list are added by the next run, and none twice", async () => {
  const before = [uuid(), uuid()], gone = uuid(), { id: who } = (await me(elena)) as { id: string }
  const keep = (id: string, of: string, at: number) => env.PHOTOS.prepare("INSERT INTO photo (id, plant, at, member, small, full) VALUES (?, ?, ?, ?, x'ffd8ff', x'ffd8ff')").bind(id, of, at, who).run()
  for (const [i, id] of before.entries()) await keep(id, plant, NOW - (9 - i) * DAY)
  await sync(elena, 0, add("plant", { name: "Via", pot: "small" }, gone)); await env.DB.prepare("UPDATE plant SET removed = 1, name = '' WHERE id = ?").bind(gone).run(); await keep(uuid(), gone, NOW)
  // from a phone whose clock was ahead: not the newest for ever
  await env.PHOTOS.prepare("UPDATE photo SET at = ? WHERE id = ?").bind(NOW + 90 * DAY, before[1]).run()
  await run(NOW)
  const first = await sync(elena)
  expect(first.rows.answer.map(({ rev: _, ...a }) => a).sort((a, b) => a.at - b.at)).toEqual(before.map((id, i) => ({ id, plant, member: who, kind: "photo", at: i ? NOW : NOW - 9 * DAY, undone: 0, note: null })))
  await run(NOW + 30 * MINUTE)
  expect((await sync(elena)).rev).toBe(first.rev)
})

test("taken away it is gone within half an hour, and never comes back", async () => {
  const [a, b] = [uuid(), uuid()]
  await sync(elena, 0, shot(a, NOW - DAY), shot(b, NOW)); await put(elena, a, NOW - DAY); await put(elena, b, NOW)
  await sync(elena, 0, undo(a)); await run(NOW + 30 * MINUTE)
  expect(await kept()).toEqual([b])
  // someone else puts it back, or sends it again: a phone that was off for days
  await sync(elena, 0, undo(a, 0)); await put(elena, a, NOW - DAY)
  expect((await sync(elena)).rows.answer.find((x) => x.id === a)).toMatchObject({ undone: 1 })
  await run(NOW + 60 * MINUTE)
  expect(await kept()).toEqual([b])
  // any other answer can be taken back and put again
  const drink = uuid(); await sync(elena, 0, add("answer", { plant, kind: "watered", at: NOW }, drink), undo(drink)); await sync(elena, 0, undo(drink, 0))
  expect((await sync(elena)).rows.answer.find((x) => x.id === drink)).toMatchObject({ undone: 0 })
})

test("a young person takes away only their own", async () => {
  const paolo = await person(elena, "Paolo", "young"), [hers, his] = [uuid(), uuid()]
  await sync(elena, 0, shot(hers, NOW)); await sync(paolo, 0, shot(his, NOW))
  await sync(paolo, 0, undo(hers), undo(his))
  const { rows } = await sync(elena)
  expect([hers, his].map((id) => rows.answer.find((a) => a.id === id)!.undone)).toEqual([0, 1])
  // but the watering of someone else, as before
  const drink = uuid(); await sync(elena, 0, add("answer", { plant, kind: "watered", at: NOW }, drink)); await sync(paolo, 0, undo(drink))
  expect((await sync(elena)).rows.answer.find((a) => a.id === drink)!.undone).toBe(1)
})

test("the photo of a problem keeps what it is of when its bytes come", async () => {
  const close = uuid()
  await sync(elena, 0, add("answer", { plant, kind: "photo", at: NOW, note: "mites" }, close)); await put(elena, close, NOW)
  expect((await sync(elena)).rows.answer.map((a) => [a.id, a.note])).toEqual([[close, "mites"]])
})
