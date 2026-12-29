import { env } from "cloudflare:workers"
import { expect, test } from "vitest"
import type { Change, Exchange } from "../../shared/types.ts"
import { DAY, home, me, person, post } from "./people.ts"

const uuid = () => crypto.randomUUID()
const NOW = Date.parse("2027-04-13T16:00:00Z")
async function sync(cookie: string, since = 0, changes: unknown[] = []): Promise<Exchange> {
  const r = await post("/api/sync", { since, changes }, cookie)
  expect(r.status).toBe(200)
  return r.json()
}
const place = (id: string, more = {}): Change => ({ table: "place", id, add: true, set: { name: "Balcone sud", kind: "balcony", position: 1, ...more } })
const plant = (id: string, more = {}): Change => ({ table: "plant", id, add: true, set: { name: "Basilico", pot: "medium", ...more } })
const answer = (id: string, of: string, more = {}): Change => ({ table: "answer", id, add: true, set: { plant: of, kind: "watered", at: NOW - DAY, ...more } })

test("what one phone adds, another receives, and then only what is new", async () => {
  const elena = await home(), bruno = await person(elena)
  const south = uuid(), basil = uuid(), watered = uuid()
  const mine = await sync(elena, 0, [place(south, { faces: "S", sun: 6 }), plant(basil, { place: south, type: "herb", species: "Ocimum basilicum", wild: "d476" }), answer(watered, basil)])
  expect(mine.refused).toEqual([])

  const his = await sync(bruno)
  expect(his).toMatchObject({ rev: mine.rev, fresh: true, more: false })
  expect(his.rows.member.map((m) => [m.name, m.role, m.removed])).toEqual([["Elena", "adult", 0], ["Bruno", "adult", 0]])
  expect(his.rows.place).toEqual([{ id: south, rev: mine.rev, name: "Balcone sud", kind: "balcony", faces: "S", sun: 6, winter: null, rain: 0, soil: null, position: 1, removed: 0 }])
  expect(his.rows.plant).toEqual([{ id: basil, rev: mine.rev, name: "Basilico", type: "herb", species: "Ocimum basilicum", wild: "d476", place: south, near: null, pot: "medium", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0 }])
  expect(his.rows.answer).toEqual([{ id: watered, rev: mine.rev, plant: basil, member: (await me(elena) as { id: string }).id, kind: "watered", at: NOW - DAY, undone: 0, note: null }])

  expect(await sync(bruno, his.rev)).toEqual({ rev: his.rev, rows: { home: [], weather: [], member: [], place: [], plant: [], answer: [] }, fresh: false, more: false, refused: [] })
  await sync(elena, mine.rev, [{ table: "place", id: south, set: { rain: 1 } }])
  const news = await sync(bruno, his.rev)
  expect(news.rows.place).toMatchObject([{ id: south, rain: 1, sun: 6 }])
  expect([news.rows.plant, news.rows.answer, news.rows.member]).toEqual([[], [], []])
})

test("a new member of the family reaches the phones that are already in", async () => {
  const elena = await home(), { rev } = await sync(elena)
  await person(elena, "Paolo", "young")
  expect((await sync(elena, rev)).rows.member).toMatchObject([{ name: "Paolo", role: "young" }])
})

test("two people change different things about a plant: both stay. The same thing: the last one", async () => {
  const elena = await home(), bruno = await person(elena), id = uuid()
  await sync(elena, 0, [plant(id)])
  await sync(elena, 0, [{ table: "plant", id, set: { name: "Basilico greco" } }])
  await sync(bruno, 0, [{ table: "plant", id, set: { pot: "large" } }])
  await sync(bruno, 0, [{ table: "plant", id, set: { type: "herb" } }])
  await sync(elena, 0, [{ table: "plant", id, set: { type: "mediterranean" } }])
  expect((await sync(bruno)).rows.plant).toMatchObject([{ name: "Basilico greco", pot: "large", type: "mediterranean" }])
})

test("the same things sent twice are there once, and what happened in between stays", async () => {
  const elena = await home(), bruno = await person(elena), id = uuid(), drink = uuid(), same = [plant(id), answer(drink, id)]
  await sync(elena, 0, same)
  await sync(bruno, 0, [{ table: "plant", id, set: { name: "Menta" } }, { table: "answer", id: drink, set: { undone: 1 } }])
  await sync(elena, 0, same)
  const all = await sync(elena)
  expect(all.rows.plant).toMatchObject([{ name: "Menta" }])
  expect(all.rows.answer).toMatchObject([{ undone: 1 }])
})

test("an answer belongs to whoever sent it, never from the future, and can only be undone", async () => {
  const elena = await home(), bruno = await person(elena), id = uuid(), a = uuid(), b = uuid(), hers = (await me(elena) as { id: string }).id, his = (await me(bruno) as { id: string }).id
  expect((await sync(elena, 0, [plant(id), answer(a, id, { at: NOW + DAY }), answer(b, id, { member: his })])).refused).toEqual([b])
  expect((await sync(bruno)).rows.answer).toMatchObject([{ id: a, member: hers, at: NOW }])
  for (const set of [{ kind: "moist" }, { at: 1 }, { plant: uuid() }, { member: his }, { undone: 1, kind: "moist" }]) expect((await sync(bruno, 0, [{ table: "answer", id: a, set }])).refused).toEqual([a])
  expect((await sync(bruno, 0, [{ table: "answer", id: a, set: { undone: 1 } }])).rows.answer).toMatchObject([{ member: hers, kind: "watered", at: NOW, undone: 1 }])
})

test("a young person cannot remove; the rest of what they sent goes in", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young"), id = uuid(), drink = uuid()
  await sync(elena, 0, [plant(id)])
  const r = await sync(paolo, 0, [{ table: "plant", id, set: { removed: 1 } }, { table: "plant", id, set: { name: "Salvia" } }, answer(drink, id)])
  expect(r.refused).toEqual([id])
  expect(r.rows.plant).toMatchObject([{ name: "Salvia", removed: 0 }])
  expect(r.rows.answer).toHaveLength(1)
  expect((await sync(elena, 0, [{ table: "plant", id, set: { removed: 1 } }])).rows.plant).toMatchObject([{ removed: NOW }])
})

test("one bad change is left out and named, the others go in", async () => {
  const elena = await home(), good = uuid(), id = uuid(), who = (await me(elena) as { id: string }).id
  const bad: unknown[] = [
    { table: "member", id: who, set: { role: "young" } }, { table: "home", id, set: { town: "Milano" } }, { table: "session", id, set: {} }, { table: "__proto__", id, set: {} },
    place(id, { name: "" }), place(id, { name: "x".repeat(41) }), place(id, { name: " spazi " }), place(id, { kind: "roof" }), place(id, { faces: "sud" }), place(id, { sun: 25 }), place(id, { sun: "6" }), place(id, { rain: true }), place(id, { rain: 3 }), place(id, { winter: 25 }), place(id, { position: null }), place(id, { rev: 9 }),
    plant(id, { type: "cactus" }), plant(id, { pot: null }), plant(id, { place: "balcone" }), plant(id, { near: "door" }), plant(id, { photo: "../x" }), plant(id, { species: "basilico" }), plant(id, { species: "Ocimum <b>" }), plant(id, { species: 7 }), plant(id, { wild: "z999" }), plant(id, { wild: "" }), plant(id, { "name = 'x' --": 1 }), { table: "plant", id, add: true, set: { name: "Senza vaso" } },
    answer(id, "basilico"), answer(id, good, { kind: "drunk" }), answer(id, good, { at: "ieri" }), answer(id, good, { at: 1.5 }), answer(id, good, { at: -1 }),
    { table: "plant", id, set: {} }, { table: "plant", id, set: null }, { table: "plant", id, set: [] }, { table: "plant", id: "1", set: { name: "x" } }, { table: "plant", set: { name: "x" } }, null, 7,
  ]
  const r = await sync(elena, 0, [...bad, plant(good, { name: "🌿".repeat(20) })])
  expect(r.refused).toHaveLength(bad.length)
  expect(r.rows.plant).toMatchObject([{ id: good, name: "🌿".repeat(20) }])
  expect([r.rows.place, r.rows.answer]).toEqual([[], []])
  expect(r.rows.member).toMatchObject([{ role: "adult" }])
})

test("a plant put in the bin on one phone while another answers stays there, with the answer and the new name", async () => {
  const elena = await home(), bruno = await person(elena), id = uuid(), drink = uuid()
  await sync(elena, 0, [plant(id)])
  await sync(elena, 0, [{ table: "plant", id, set: { removed: 1 } }])
  const his = await sync(bruno, 0, [answer(drink, id), { table: "plant", id, set: { name: "Menta" } }])
  expect(his.refused).toEqual([])
  expect(his.rows.plant).toMatchObject([{ removed: NOW, name: "Menta" }])
  expect(his.rows.answer).toMatchObject([{ id: drink, plant: id }])
})

test("only for who is signed in, and not too much at once", async () => {
  expect((await post("/api/sync", { since: 0, changes: [] })).status).toBe(401)
  const elena = await home(), many = (n: number) => Array.from({ length: n }, () => plant(uuid()))
  for (const body of [{ since: 0, changes: many(201) }, { since: 0 }, { changes: [] }, { since: -1, changes: [] }, { since: "0", changes: [] }]) expect((await post("/api/sync", body, elena)).status).toBe(400)
  expect((await sync(elena, 0, many(200))).rows.plant).toHaveLength(200)
})

test("years of answers arrive in pages, none missing and none twice", async () => {
  const elena = await home(), id = uuid(), who = (await me(elena) as { id: string }).id
  await sync(elena, 0, [plant(id)])
  // 5,000 answers, 30 to an exchange
  await env.DB.prepare("WITH RECURSIVE n (i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 4999) INSERT INTO answer (id, rev, plant, member, kind, at) SELECT 'old-' || i, 10 + i / 30, ?, ?, 'watered', i FROM n").bind(id, who).run()
  await env.DB.prepare("UPDATE counter SET rev = 500").run()
  const seen: string[] = [], pages: Exchange[] = []
  let since = 0
  do { const p = await sync(elena, since); pages.push(p); seen.push(...p.rows.answer.map((a) => a.id)); since = p.rev } while (pages.at(-1)!.more)
  expect(pages.length).toBe(3)
  expect(pages.map((p) => p.fresh)).toEqual([true, false, false])
  expect(seen).toHaveLength(5000)
  expect(new Set(seen).size).toBe(5000)
  expect(since).toBe(500)
  expect(pages[0]!.rows.plant).toHaveLength(1)
})

test("a phone that knows more than the server gets everything from the start", async () => {
  const elena = await home(), id = uuid(), { rev } = await sync(elena, 0, [plant(id)])
  const back = await sync(elena, rev + 1, [{ table: "plant", id, set: { name: "Salvia" } }])
  expect(back).toMatchObject({ fresh: true, rev: rev + 1 })
  expect(back.rows.plant).toMatchObject([{ name: "Salvia" }])
  expect(back.rows.member).toHaveLength(1)
})
