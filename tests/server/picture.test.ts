// A person's picture: one for all their families, seen only there.
import { env } from "cloudflare:workers"
import { beforeEach, expect, test } from "vitest"
import type { Account, Exchange, Member } from "../../shared/types.ts"
import { call } from "./call.ts"
import { family, home, invite, me, of, person, post } from "./people.ts"

const id = () => crypto.randomUUID(), idOf = async (cookie: string) => ((await me(cookie)) as Account).id
const jpeg = (size = 2000, seed = 7) => Uint8Array.from({ length: size }, (_, i) => [0xff, 0xd8, 0xff][i] ?? (i * seed) % 256)
const choose = (cookie: string, picture: unknown) => call("/api/picture", { method: "PUT", body: JSON.stringify({ picture }), headers: { cookie } })
function photo(cookie: string, one = id(), bytes: Uint8Array<ArrayBuffer> | string = jpeg(), at?: string): Promise<Response> {
  const form = new FormData()
  form.set("photo", typeof bytes === "string" ? bytes : new Blob([bytes]))
  return call(`/api/portrait/${one}`, { method: "PUT", body: form, headers: { cookie, ...of(at) } })
}
const see = (cookie: string, one: string, at?: string) => call(`/api/portrait/${one}`, { headers: { cookie, ...of(at) } })
const exchange = async (cookie: string, since = 0, at?: string) => (await post("/api/sync", { since, changes: [] }, cookie, of(at))).json<Exchange>()
const people = async (cookie: string, at?: string): Promise<Record<string, Member["picture"]>> => Object.fromEntries((await exchange(cookie, 0, at)).rows.member.map((m) => [m.name, m.picture]))
const portraits = async () => (await env.DB.prepare("SELECT id FROM portrait ORDER BY id").all<{ id: string }>()).results.map((r) => r.id)

let elena: string, bruno: string, nonni: string
beforeEach(async () => { elena = await home(); bruno = await person(elena, "Bruno"); nonni = await family(elena) })

test("a drawing is seen in every family of that person, and in no other", async () => {
  // Carla has a family where Elena is not
  const carla = await person(bruno, "Carla"), zii = await family(carla, "Zii"), { rev } = await exchange(elena)
  expect(await people(bruno)).toEqual({ Elena: null, Bruno: null, Carla: null })
  expect((await choose(elena, "frog")).status).toBe(200)
  for (const [cookie, at] of [[bruno, undefined], [elena, nonni]] as const) expect((await exchange(cookie, rev, at)).rows.member.map((m) => [m.name, m.picture])).toEqual([["Elena", "frog"]])
  expect((await exchange(carla, rev, zii)).rows.member).toEqual([])
  expect((await choose(elena, null)).status).toBe(200)
  expect(await people(bruno)).toMatchObject({ Elena: null })
})

test("a young person has one too", async () => {
  const paolo = await person(elena, "Paolo", "young")
  expect((await choose(paolo, "snail")).status).toBe(200)
  expect(await people(bruno)).toMatchObject({ Paolo: "snail" })
})

test("a photo comes back as it was, to whoever is in a family with that person", async () => {
  const one = id(), carla = await person(bruno, "Carla"), zii = await family(carla, "Zii"), dario = await person(carla, "Dario", "adult", zii)
  expect((await photo(elena, one, jpeg(40_000))).status).toBe(200)
  expect(await people(elena, nonni)).toEqual({ Elena: one })
  for (const [cookie, at] of [[bruno, undefined], [elena, undefined], [elena, nonni]] as const) {
    const r = await see(cookie, one, at)
    expect([r.status, r.headers.get("content-type"), r.headers.get("x-content-type-options")]).toEqual([200, "image/jpeg", "nosniff"])
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(jpeg(40_000))
  }
  expect((await see(dario, one, zii)).status).toBe(404)
  // not even to someone who is with her elsewhere, asking about a family where she is not
  expect((await see(carla, one, zii)).status).toBe(404)
  expect((await see(dario, one)).status).toBe(403)
  expect((await see("", one)).status).toBe(401)
})

test("only one is kept: the one before is gone as soon as another is chosen", async () => {
  const [one, two, his] = [id(), id(), id()]
  await photo(bruno, his)
  await photo(elena, one)
  await photo(elena, two, jpeg(3000, 11))
  expect(await portraits()).toEqual([two, his].sort())
  expect((await see(bruno, one)).status).toBe(404)
  expect(new Uint8Array(await (await see(bruno, two)).arrayBuffer())).toEqual(jpeg(3000, 11))
  await choose(elena, "bee")
  expect(await portraits()).toEqual([his])
  await photo(elena, one); await choose(elena, null)
  expect(await portraits()).toEqual([his])
})

test("sent again after the answer got lost, it is there once", async () => {
  const one = id()
  for (let i = 0; i < 2; i++) expect((await photo(elena, one)).status).toBe(200)
  expect(await portraits()).toEqual([one])
  expect(await people(bruno)).toMatchObject({ Elena: one })
})

test("one that comes late does not take the place of what was chosen after it, on another phone", async () => {
  const one = id()
  await photo(elena, one); await choose(elena, "bee")
  // sent again by a phone that never got the answer: it is what she did last, there
  expect((await photo(elena, one)).status).toBe(200)
  expect([await portraits(), (await people(bruno)).Elena]).toEqual([[one], one])
})

test("the id of somebody else's changes nothing", async () => {
  const his = id(), mine = id()
  await photo(bruno, his); await photo(elena, mine)
  expect((await photo(elena, his, jpeg(100, 3))).status).toBe(400)
  expect(await people(bruno)).toEqual({ Elena: mine, Bruno: his })
  expect(new Uint8Array(await (await see(elena, his)).arrayBuffer())).toEqual(jpeg())
  expect(await portraits()).toEqual([mine, his].sort())
})

test("only what the app has, and only small photos", async () => {
  await choose(elena, "can")
  for (const wrong of ["rose", 7, "", "constructor", ["frog"], id(), undefined]) expect([wrong, (await choose(elena, wrong)).status]).toEqual([wrong, 400])
  for (const [one, bytes] of [["not-an-id", jpeg()], [id(), jpeg(40_001)], [id(), new Uint8Array(200)], [id(), new Uint8Array(0)], [id(), "<svg onload=alert(1)>"]] as const) expect((await photo(elena, one, bytes)).status).toBe(400)
  expect((await call(`/api/portrait/${id()}`, { method: "PUT", body: "nothing", headers: { cookie: elena } })).status).toBe(400)
  for (const r of [await choose("", "frog"), await photo("")]) expect(r.status).toBe(401)
  expect([await people(bruno), await portraits()]).toEqual([{ Elena: "can", Bruno: null }, []])
})

test("a phone cannot write it as one of its changes, not even of oneself", async () => {
  const mine = await idOf(elena), r = await (await post("/api/sync", { since: 0, changes: [{ table: "member", id: mine, set: { picture: "frog" } }] }, elena)).json<Exchange>()
  expect([r.refused, r.rows.member.find((m) => m.id === mine)!.picture]).toEqual([[mine], null])
})

test("out of a family it is seen there no more, and stays in the others", async () => {
  const one = id()
  await post("/api/join", { invite: await invite(elena, "Bruno", "adult", nonni) }, bruno)
  await photo(bruno, one)
  const { rev } = await exchange(elena)
  expect((await call("/api/member", { method: "DELETE", body: JSON.stringify({ id: await idOf(bruno) }), headers: { cookie: elena } })).status).toBe(200)
  expect((await exchange(elena, rev)).rows.member.map((m) => [m.name, m.removed, m.picture])).toEqual([["Bruno", 1, null]])
  expect([(await see(elena, one)).status, (await see(elena, one, nonni)).status]).toEqual([404, 200])
  expect(await people(elena, nonni)).toMatchObject({ Bruno: one })
  // a change of his is no news for a family he is not in
  const after = await exchange(elena)
  await choose(bruno, "peas")
  expect((await exchange(elena, after.rev)).rows.member).toEqual([])
})

test("a new family and one joined later have it from the start", async () => {
  await choose(elena, "potsy"); await choose(bruno, "tulip")
  const amici = await family(elena, "Amici", { people: [await idOf(bruno)] })
  expect(await people(elena, amici)).toEqual({ Elena: "potsy", Bruno: "tulip" })
  await post("/api/join", { invite: await invite(elena, "Bruno", "adult", nonni) }, bruno)
  expect(await people(elena, nonni)).toEqual({ Elena: "potsy", Bruno: "tulip" })
})

test("whoever is in no family any more leaves no photo behind", async () => {
  const out = (id: string) => call("/api/member", { method: "DELETE", body: JSON.stringify({ id }), headers: { cookie: elena } }), of = async (name: string) => (await env.DB.prepare("SELECT picture FROM person WHERE name = ?").bind(name).first<{ picture: string | null }>())?.picture
  const mine = id(), his = await idOf(bruno), paolo = await person(elena, "Paolo", "young"), anna = await person(elena, "Anna", "adult", nonni)
  await photo(elena, mine); await photo(bruno); await photo(paolo); await photo(anna, id(), jpeg(), nonni)
  await env.DB.prepare("UPDATE portrait SET copied = 1 WHERE person = ?").bind(his).run()
  expect((await out(his)).status).toBe(200)
  expect([await of("Bruno"), (await portraits()).length]).toEqual([null, 3])
  // it was in the copy: there it goes with the next one
  expect((await env.DB.prepare("SELECT file FROM owed ORDER BY file").all()).results).toEqual([{ file: "all" }, { file: "history" }])
  expect((await call("/api/leave-family", { method: "POST", headers: { cookie: paolo } })).status).toBe(200)
  expect([await of("Paolo"), (await portraits()).length]).toEqual([null, 2])
  // Elena is still in the first one
  expect((await call("/api/leave-family", { method: "POST", headers: { cookie: elena, "x-home": nonni } })).status).toBe(200)
  expect(await of("Elena")).toBe(mine)
})
