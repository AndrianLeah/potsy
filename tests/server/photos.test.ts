import { env } from "cloudflare:workers"
import { expect, test } from "vitest"
import { call } from "./call.ts"
import { home, person, post } from "./people.ts"

const uuid = () => crypto.randomUUID()
/** A plant for the photos to be of. */
async function plantOf(cookie: string): Promise<string> { const id = uuid(); await post("/api/changes", { changes: [{ table: "plant", id, add: true, set: { name: "Basilico", pot: "small" } }] }, cookie); return id }
/** Bytes that start like a JPEG and then hold every value. */
const jpeg = (size: number, from = 0) => new Uint8Array(size).map((_, i) => [0xff, 0xd8, 0xff][i] ?? (i * 7 + from) % 256)
function put(id: string, parts: Record<string, Uint8Array | string>, cookie = ""): Promise<Response> {
  const body = new FormData()
  for (const [k, v] of Object.entries(parts)) body.append(k, typeof v === "string" ? v : new Blob([v as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }))
  return call(`/api/photo/${id}`, { method: "PUT", body, headers: { cookie } })
}
const get = async (path: string, cookie: string) => { const r = await call(`/api/photo/${path}`, { headers: { cookie } }); return { status: r.status, type: r.headers.get("content-type"), bytes: new Uint8Array(await r.arrayBuffer()) } }

test("both sizes come back as they were, also on another phone", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young"), id = uuid(), plant = await plantOf(elena), small = jpeg(12_000), full = jpeg(300_000, 5)
  expect((await put(id, { plant, at: "1807632000000", small, full }, paolo)).status).toBe(200)
  const list = await get(`${id}?small`, elena), page = await get(id, elena)
  expect([list.status, list.type, page.status, page.type]).toEqual([200, "image/jpeg", 200, "image/jpeg"])
  expect(list.bytes).toEqual(small)
  expect(page.bytes).toEqual(full)
  expect(await env.PHOTOS.prepare("SELECT plant, at, typeof(small) AS s, length(full) AS f, copied FROM photo").first()).toEqual({ plant, at: 1807632000000, s: "blob", f: 300_000, copied: 0 })
})

test("sent twice it is kept once, and the first stays", async () => {
  const elena = await home(), id = uuid(), plant = await plantOf(elena)
  await put(id, { plant, at: "1", small: jpeg(100), full: jpeg(200) }, elena)
  expect((await put(id, { plant, at: "1", small: jpeg(100, 9), full: jpeg(200, 9) }, elena)).status).toBe(200)
  expect((await get(id, elena)).bytes).toEqual(jpeg(200))
})

test("only photos, of a phone's size, from the family", async () => {
  const elena = await home(), id = uuid(), good = { plant: uuid(), at: "1", small: jpeg(100), full: jpeg(200) }
  for (const [where, parts] of [
    [id, { ...good, full: new Uint8Array(200) }], [id, { ...good, small: new Uint8Array(0) }], [id, { ...good, full: jpeg(300_001) }], [id, { ...good, small: jpeg(50_001) }],
    [id, { ...good, full: "<svg onload=alert(1)>" }], [id, { ...good, plant: "basil" }], [id, { ...good, at: "today" }], [id, { plant: good.plant, at: "1" }], ["not-an-id", good],
  ] as [string, Record<string, Uint8Array | string>][]) expect((await put(where, parts, elena)).status, JSON.stringify(Object.keys(parts))).toBe(400)
  expect((await call(`/api/photo/${id}`, { method: "PUT", body: "nothing", headers: { cookie: elena } })).status).toBe(400)
  expect((await put(id, good)).status).toBe(401)
  expect((await get(id, "")).status).toBe(401)
  expect((await get(id, elena)).status).toBe(404)
  expect((await get("not-an-id", elena)).status).toBe(404)
})

test("the photo of a problem says so itself: what the phone noted about it may be lost", async () => {
  const elena = await home(), plant = await plantOf(elena), close = uuid(), own = uuid(), known = uuid(), parts = { plant, at: "1", small: jpeg(100), full: jpeg(200) }
  const notes = async () => (await env.DB.prepare("SELECT id, note FROM answer WHERE kind = 'photo'").all<{ id: string; note: string | null }>()).results.sort((a, b) => a.id.localeCompare(b.id))
  await post("/api/changes", { changes: [{ table: "answer", id: known, add: true, set: { plant, kind: "photo", at: 1, note: "rot" } }] }, elena)
  for (const [id, note] of [[close, { note: "mites" }], [own, {}], [known, { note: "mites" }]] as const) expect((await put(id, { ...parts, ...note }, elena)).status).toBe(200)
  // what was noted stays as it was
  const is = [{ id: close, note: "mites" }, { id: own, note: null }, { id: known, note: "rot" }].sort((a, b) => a.id.localeCompare(b.id))
  expect(await notes()).toEqual(is)
  for (const note of ["<b>", "Mites", "x".repeat(13)]) expect((await put(uuid(), { ...parts, note }, elena)).status).toBe(400)
  expect(await notes()).toEqual(is)
})
