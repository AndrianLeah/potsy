// A door of someone - a device that is in, a PIN, a finger, messages - never opens a family in which someone who may hold that door is not an adult. Only the device that asks stays.
import { env } from "cloudflare:workers"
import { beforeEach, expect, test } from "vitest"
import { call } from "./call.ts"
import { byFinger, enter, finger, isIn, messages, pinOf, reached, usePin } from "./devices.ts"
import { idOf } from "./full.ts"
import { family, home, invite, of, person, post } from "./people.ts"

const drop = (who: string, cookie: string, at?: string) => call("/api/member", { method: "DELETE", body: JSON.stringify({ id: who }), headers: { cookie, ...of(at) } })
const join = async (link: string, cookie: string) => expect((await post("/api/join", { invite: link }, cookie)).status).toBe(200)
/** Who may hold each door of this kind, besides whose it is. */
const holders = async (kind: string, who: string) => (await env.DB.prepare(`SELECT "by" FROM ${kind} WHERE person = ? ORDER BY rowid`).bind(who).all<{ by: string | null }>()).results.map((r) => (r.by === null ? null : (JSON.parse(r.by) as string[]).sort()))

let elena: string, bruno: string, e: string, b: string
beforeEach(async () => { elena = await home(); bruno = await person(elena); [e, b] = [await idOf(elena), await idOf(bruno)] })

test("whoever may hold the device a PIN is made on may hold what that PIN opens", async () => {
  const anna = await person(elena, "Anna"), carlo = await person(elena, "Carlo"), dario = await person(elena, "Dario"), d = await idOf(dario)
  // Anna is in as Carlo, and from there as Dario
  const first = await enter(await pinOf(anna, await idOf(carlo))), further = await enter(await pinOf(first)), next = await enter(await pinOf(first, d)), open = await pinOf(first, d)
  expect(await Promise.all([first, further, next].map(isIn))).toEqual([true, true, true])
  // a family where Carlo is an adult and Anna is not in
  await family(carlo, "Mare", { people: [d] })
  expect(await Promise.all([first, further, next].map(isIn))).toEqual([false, false, false])
  expect((await usePin(open)).status).toBe(403)
  expect(await Promise.all([carlo, dario, anna].map(isIn))).toEqual([true, true, true])
})

test("not only the first of them: whoever made the second PIN may have kept the device", async () => {
  const paolo = await person(elena, "Paolo", "young"), p = await idOf(paolo)
  const hers = await enter(await pinOf(bruno, e)), kept = await enter(await pinOf(hers, p)), open = await pinOf(hers, p)
  await family(bruno, "Mare", { people: [p] })
  expect(await Promise.all([kept, paolo, hers].map(isIn))).toEqual([false, true, true])
  expect((await usePin(open)).status).toBe(403)
})

test("on a device that stayed because it asked, nobody gets a PIN that lets its holders into a family of theirs", async () => {
  const carla = await person(elena, "Carla"), c = await idOf(carla), hers = await enter(await pinOf(bruno, e)), said = async (r: Promise<Response>) => { const got = await r; return [got.status, (await got.json<{ error?: string }>()).error] }
  // Bruno made Elena's PIN, and may have kept the device; from there she makes a family without him, and brings Carla along
  await family(hers, "Mare", { people: [c] })
  expect(await isIn(hers)).toBe(true)
  expect(await said(post("/api/pin", { member: c }, hers))).toEqual([403, "other-family"])
  // Carla makes it herself, and so does Elena on a device that only she holds
  expect((await usePin(await pinOf(carla))).status).toBe(200)
  expect((await usePin(await pinOf(elena, c))).status).toBe(200)
  // for herself Elena still can: it may be her only device
  expect((await usePin(await pinOf(hers))).status).toBe(200)
})

test("each door says who may hold it besides whose it is, or nobody", async () => {
  const paolo = await person(elena, "Paolo", "young"), p = await idOf(paolo), hers = await enter(await pinOf(bruno, e)), his = await enter(await pinOf(hers, p))
  await finger(paolo); await finger(his); await pinOf(his)
  expect(await holders("session", p)).toEqual([null, [e, b].sort()])
  expect(await holders("passkey", p)).toEqual([null, [e, b].sort()])
  expect(await holders("pin", p)).toEqual([[e, b].sort()])
  // made for Bruno on a device of Elena's that he may hold: his own name says nothing
  await pinOf(hers, b)
  expect(await holders("pin", b)).toEqual([[e]])
})

test("someone enters a family: a finger or messages left on a device that signed out do not come along", async () => {
  const taken = await enter(await pinOf(elena, b)), phone = await finger(taken)
  await messages(taken, "taken"); await messages(bruno, "bruno")
  await env.DB.prepare("INSERT INTO push SELECT 'https://push.example/before', person, p256dh, auth, origin, created, NULL, lang FROM push WHERE endpoint LIKE '%/bruno'").run()
  await env.DB.prepare("INSERT INTO push SELECT 'https://push.example/gone', person, p256dh, auth, origin, created, 'gone', lang FROM push WHERE endpoint LIKE '%/bruno'").run()
  expect((await post("/api/leave", {}, taken)).status).toBe(200)
  // in the families of before it still opens: Elena is an adult there
  expect((await byFinger(phone)).status).toBe(200)
  await env.DB.prepare('DELETE FROM session WHERE "by" IS NOT NULL').run()

  await family(bruno, "Mare")
  expect((await byFinger(phone)).status).toBe(403)
  // those still in register again when they open; this one asked
  expect(await reached()).toEqual(["bruno"])
})

test("the same for whoever joins with an invitation, or is brought along", async () => {
  const carlo = await person(elena, "Carlo"), mare = await family(carlo, "Mare")
  for (const come of [async () => join(await invite(carlo, "Bruno", "young", mare), bruno), () => family(carlo, "Monti", { people: [b] })]) {
    const taken = await enter(await pinOf(elena, b)), phone = await finger(taken), own = await finger(bruno), open = await pinOf(elena, b)
    await post("/api/leave", {}, taken)
    await come()
    expect([(await byFinger(phone)).status, (await usePin(open)).status, (await byFinger(own)).status]).toEqual([403, 403, 200])
    // out again of what they came into, so that Elena can make them a PIN once more
    await drop(b, carlo, mare)
  }
})

test("the device that asks stays, with its finger and its messages", async () => {
  const taken = await enter(await pinOf(elena, b)), phone = await finger(taken)
  await messages(taken, "taken"); await messages(bruno, "bruno")
  await family(taken, "Mare")
  expect([await isIn(taken), await isIn(bruno), (await byFinger(phone)).status]).toEqual([true, true, 200])
  expect(await reached()).toEqual(["bruno", "taken"])
})

/** Carlo, whose phone Bruno set up and Elena another; and Dario, who is not in the first family. */
async function others() {
  const nonni = await family(elena, "Nonni", { people: [b] }), carlo = await person(elena, "Carlo"), dario = await person(elena, "Dario", "adult", nonni), c = await idOf(carlo)
  const his = await enter(await pinOf(bruno, c)), hers = await enter(await pinOf(elena, c)), elsewhere = await enter(await pinOf(bruno, await idOf(dario), nonni)), phone = await finger(his), kept = await finger(hers)
  for (const [cookie, name] of [[his, "his"], [hers, "hers"], [elsewhere, "elsewhere"], [carlo, "carlo"]] as const) await messages(cookie, name)
  return { carlo, c, his, hers, elsewhere, phone, kept, open: await pinOf(bruno, c) }
}
test("someone goes out of a family: what they set up for the others of it no longer opens it", async () => {
  for (const out of [() => drop(b, elena), () => post("/api/leave-family", {}, bruno)]) {
    const { carlo, his, hers, elsewhere, phone, kept, open } = await others()
    expect((await out()).status).toBe(200)
    expect(await Promise.all([his, hers, elsewhere, carlo, elena, bruno].map(isIn))).toEqual([false, true, true, true, true, true])
    expect([(await byFinger(phone)).status, (await byFinger(kept)).status, (await usePin(open)).status]).toEqual([403, 200, 403])
    expect(await reached()).toEqual(["carlo", "elsewhere", "hers"])
    await join(await invite(elena), bruno)
    await env.DB.prepare("DELETE FROM push").run()
  }
})

test("the only phone of the last adult was set up by the one they take out: it stays", async () => {
  const hers = await enter(await pinOf(bruno, e)), phone = await finger(hers)
  await messages(hers, "hers")
  expect((await drop(b, hers)).status).toBe(200)
  expect([await isIn(hers), (await byFinger(phone)).status, await reached()]).toEqual([true, 200, ["hers"]])
})

test("whoever may not go out closes nothing", async () => {
  const paolo = await person(elena, "Paolo", "young"), hers = await enter(await pinOf(bruno, e)), his = await enter(await pinOf(elena, await idOf(paolo)))
  expect((await drop(b, hers)).status).toBe(200)
  // he is out already: asked again from another phone, the one that asked first stays
  expect((await drop(b, elena)).status).toBe(404)
  // the last adult stays, and so does what she set up
  expect((await post("/api/leave-family", {}, elena)).status).toBe(409)
  expect(await Promise.all([hers, his].map(isIn))).toEqual([true, true])
})

test("whoever signs out has no more messages on that device, and comes back with a finger", async () => {
  const phone = await finger(bruno)
  await messages(bruno, "bruno"); await messages(elena, "elena")
  await post("/api/leave", {}, bruno)
  expect(await reached()).toEqual(["elena"])
  expect((await byFinger(phone)).status).toBe(200)
})

test("an invitation goes with whoever made it, also when it was made on a device that they set up for someone else", async () => {
  const carlo = await person(elena, "Carlo"), his = await enter(await pinOf(bruno, await idOf(carlo)))
  const [own, through, good] = [await invite(bruno, "Marta"), await invite(his, "Nora"), await invite(carlo, "Ada")]
  const { invites } = await (await call("/api/family", { headers: { cookie: elena } })).json<{ invites: { id: string; name: string }[] }>()
  const again = await (await post("/api/invite", { again: invites.find((i) => i.name === "Ada")!.id }, his)).json<{ link: string }>()
  // he has another family, and stays who he is
  await family(bruno, "Mare")
  await drop(b, elena)
  const open = async (link: string) => (await call(`/api/invite/${link}`)).status
  expect(await Promise.all([own, through, good, again.link.split("/i/")[1]!].map(open))).toEqual([404, 404, 404, 404])
  // one made as an adult does not come back to life with someone who is young now
  await join(await invite(elena, "Bruno", "young"), bruno)
  expect(await open(own)).toBe(404)
  expect(await open(await invite(carlo, "Luca"))).toBe(200)
})
