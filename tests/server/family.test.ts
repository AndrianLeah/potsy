// Who is in, on which phones, and how to take one out.
import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import worker from "../../server/index.ts"
import type { Family } from "../../shared/types.ts"
import { browser } from "./browser.ts"
import { call } from "./call.ts"
import { cookieOf, DAY, home, invite, me, person, post } from "./people.ts"
import { newPhone, type Phone } from "./phone.ts"

let sent: Request[] = []
beforeEach(() => { sent = []; vi.spyOn(globalThis, "fetch").mockImplementation(async (to, init) => { sent.push(new Request(to as string, init)); return new Response(null, { status: 201 }) }) })
afterEach(() => { vi.restoreAllMocks() })

const family = async (cookie: string) => (await call("/api/family", { headers: { cookie } })).json<Family>()
const drop = (what: "invite" | "device" | "member", id: string, cookie = "") => call(`/api/${what}`, { method: "DELETE", body: JSON.stringify({ id }), headers: { cookie } })
const idOf = async (cookie: string) => ((await me(cookie)) as { id: string }).id
const isIn = async (cookie: string) => (await call("/api/me", { headers: { cookie } })).status === 200
/** The same person on one more device. */
async function second(cookie: string, device = "Computer"): Promise<string> {
  const { pin } = await (await post("/api/pin", {}, cookie)).json<{ pin: string }>()
  return cookieOf(await post("/api/pin/use", { pin, device }))
}
const register = async (cookie: string, name: string, lang?: string) => { const b = await browser(name); await call("/api/push", { method: "PUT", body: JSON.stringify({ ...b.subscription, lang }), headers: { cookie } }); return b }
/** The evening message, with a plant nobody has watered yet. */
async function evening(cookie: string): Promise<string[]> {
  await post("/api/changes", { changes: [{ table: "plant", id: crypto.randomUUID(), add: true, set: { name: "Basilico", pot: "small" } }] }, cookie)
  const scheduledTime = new Date("2027-04-13T16:30:00Z")
  await worker.scheduled(createScheduledController({ scheduledTime, cron: "*/30 * * * *" }), env)
  return sent.map((r) => r.url.split("/").pop()!).sort()
}

test("an adult sees the invitations nobody has used and everyone's devices, a young person their own devices", async () => {
  const elena = await home(), bruno = await person(elena), paolo = await person(elena, "Paolo", "young"), pc = await second(elena)
  await invite(elena, "Marta", "young")
  const seen = await family(pc), now = Date.now()
  expect(seen.invites).toEqual([{ id: expect.any(String), name: "Marta", role: "young", expires: now + 7 * DAY }])
  expect(seen.devices.map(({ id, ...d }) => d)).toEqual(expect.arrayContaining([
    { member: await idOf(elena), device: "Android", seen: now, here: false }, { member: await idOf(elena), device: "Computer", seen: now, here: true },
    { member: await idOf(bruno), device: "iPhone", seen: now, here: false }, { member: await idOf(paolo), device: "iPhone", seen: now, here: false },
  ]))
  expect(seen.devices).toHaveLength(4)
  expect(await family(paolo)).toEqual({ invites: [], devices: [{ id: expect.any(String), member: await idOf(paolo), device: "iPhone", seen: now, here: true }] })
  expect((await call("/api/family")).status).toBe(401)
})

test("a new link for the same invitation: the old one stops, the week starts again", async () => {
  const elena = await home(), old = await invite(elena, "Marta", "young")
  vi.setSystemTime(Date.now() + 8 * DAY)
  // one that is over can still be sent again
  const [waiting] = (await family(elena)).invites
  const { link, expires } = await (await post("/api/invite", { again: waiting!.id }, elena)).json<{ link: string; expires: number }>(), token = link.split("/i/")[1]!
  expect(expires).toBe(Date.now() + 7 * DAY)
  expect((await call(`/api/invite/${old}`)).status).toBe(404)
  expect((await family(elena)).invites).toHaveLength(1)
  const marta = cookieOf(await post("/api/join", { invite: token, name: "Marta", device: "iPhone" }))
  expect(await me(marta)).toMatchObject({ role: "young" })
  expect((await family(elena)).invites).toEqual([])
  // used meanwhile, or never made
  for (const again of [waiting!.id, "made-up"]) expect((await post("/api/invite", { again }, elena)).status).toBe(404)
  expect((await post("/api/invite", { again: waiting!.id }, marta)).status).toBe(403)
})

test("a withdrawn invitation lets nobody in", async () => {
  const elena = await home(), token = await invite(elena), paolo = await person(elena, "Paolo", "young"), { id } = (await family(elena)).invites[0]!
  expect((await drop("invite", id, paolo)).status).toBe(403)
  expect((await drop("invite", id, elena)).status).toBe(200)
  expect((await post("/api/join", { invite: token, name: "Bruno", device: "iPhone" })).status).toBe(404)
  expect((await family(elena)).invites).toEqual([])
})

test("a lost phone is out at once: no messages, no fingerprint. The person's other device goes on", async () => {
  const elena = await home(), bruno = await person(elena), pc = await second(bruno), phone = await newPhone()
  await register(bruno, "lost"); await register(pc, "kept"); await register(elena, "elena")
  await post("/api/passkey/save", { answer: await phone.create(await (await post("/api/passkey/new", {}, bruno)).json()), device: "Android" }, bruno)
  const lost = (await family(elena)).devices.find((d) => d.device === "iPhone")!
  expect((await drop("device", lost.id, elena)).status).toBe(200)
  expect([await isIn(bruno), await isIn(pc), await isIn(elena)]).toEqual([false, true, true])
  expect((await enter(phone)).status).toBe(403)
  expect(await evening(elena)).toEqual(["elena", "kept"])
})
const enter = async (phone: Phone) => post("/api/passkey/enter", { answer: await phone.get(await (await post("/api/passkey/ask", {})).json()), device: "Android" })

test("whoever came back with a finger is on that phone, and leaves with it", async () => {
  const elena = await home(), phone = await newPhone()
  await post("/api/passkey/save", { answer: await phone.create(await (await post("/api/passkey/new", {}, elena)).json()), device: "Android" }, elena)
  await post("/api/leave", {}, elena)
  // signing out by oneself keeps the finger: it is there to come back
  const back = cookieOf(await enter(phone)), pc = await second(back)
  const lost = (await family(pc)).devices.find((d) => !d.here)!
  await drop("device", lost.id, pc)
  expect(await isIn(back)).toBe(false)
  expect((await enter(phone)).status).toBe(403)
})

test("the finger left by an earlier sign-out does not open once a phone of theirs is lost", async () => {
  const elena = await home(), bruno = await person(elena), id = await idOf(bruno), phone = await newPhone()
  await post("/api/passkey/save", { answer: await phone.create(await (await post("/api/passkey/new", {}, bruno)).json()), device: "Android" }, bruno)
  await post("/api/leave", {}, bruno)
  const { pin } = await (await post("/api/pin", { member: id }, elena)).json<{ pin: string }>()
  const back = cookieOf(await post("/api/pin/use", { pin, device: "Android" }))
  await drop("device", (await family(elena)).devices.find((d) => !d.here)!.id, elena)
  expect(await isIn(back)).toBe(false)
  expect((await enter(phone)).status).toBe(403)
})

test("what a phone registered before we wrote down which one it was goes with any lost phone of that person", async () => {
  const elena = await home(), bruno = await person(elena)
  await register(bruno, "old"); await register(elena, "elena")
  await env.DB.prepare("UPDATE push SET session = NULL").run()
  await drop("device", (await family(elena)).devices.find((d) => !d.here)!.id, elena)
  expect(await evening(elena)).toEqual(["elena"])
})

test("one's own devices can always be signed out, those of others only by an adult", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young"), pc = await second(paolo), all = (await family(elena)).devices
  const of = (device: string) => all.find((d) => d.device === device)!.id
  expect((await drop("device", of("Android"), paolo)).status).toBe(404)
  expect(await isIn(elena)).toBe(true)
  expect((await drop("device", of("Computer"), paolo)).status).toBe(200)
  expect(await isIn(pc)).toBe(false)
  expect((await drop("device", of("iPhone"))).status).toBe(401)
})

test("a removed person is out everywhere, and what they did stays", async () => {
  const elena = await home(), bruno = await person(elena), id = await idOf(bruno), pc = await second(bruno), link = await invite(bruno, "Marta"), phone = await newPhone()
  await register(bruno, "bruno"); await register(elena, "elena")
  await post("/api/passkey/save", { answer: await phone.create(await (await post("/api/passkey/new", {}, bruno)).json()), device: "Android" }, bruno)
  const plant = crypto.randomUUID()
  await post("/api/changes", { changes: [{ table: "plant", id: plant, add: true, set: { name: "Timo", pot: "small" } }, { table: "answer", id: crypto.randomUUID(), add: true, set: { plant, kind: "watered", at: Date.now() } }] }, bruno)
  const { pin } = await (await post("/api/pin", {}, bruno)).json<{ pin: string }>(), before = await (await post("/api/sync", { since: 0, changes: [] }, elena)).json<{ rev: number }>()
  expect((await drop("member", id, elena)).status).toBe(200)
  expect([await isIn(bruno), await isIn(pc)]).toEqual([false, false])
  expect((await enter(phone)).status).toBe(403)
  expect((await post("/api/pin/use", { pin, device: "" })).status).toBe(403)
  expect((await call(`/api/invite/${link}`)).status).toBe(404)
  // the other phones hear of it at their next exchange
  const news = await (await post("/api/sync", { since: before.rev, changes: [] }, elena)).json<{ rows: { member: object[]; answer: object[] } }>()
  expect(news.rows.member).toMatchObject([{ id, name: "Bruno", removed: 1 }])
  expect((await env.DB.prepare("SELECT member FROM answer").all()).results).toEqual([{ member: id }])
  expect(await evening(elena)).toEqual(["elena"])
  expect((await family(elena)).invites).toEqual([])
})

test("nobody removes themselves, a young person nobody, and an adult always remains", async () => {
  const elena = await home(), bruno = await person(elena), paolo = await person(elena, "Paolo", "young")
  const [e, b, p] = await Promise.all([elena, bruno, paolo].map(idOf)) as [string, string, string]
  expect((await drop("member", e, elena)).status).toBe(404)
  expect((await drop("member", e, paolo)).status).toBe(403)
  expect((await drop("member", crypto.randomUUID(), elena)).status).toBe(404)
  // two adults who remove each other in the same moment
  await Promise.all([drop("member", b, elena), drop("member", e, bruno)])
  expect((await env.DB.prepare("SELECT count(*) AS n FROM member WHERE role = 'adult' AND removed = 0").first<{ n: number }>())!.n).toBe(1)
  expect([await isIn(elena), await isIn(bruno)].filter(Boolean)).toHaveLength(1)
  expect(await isIn(paolo)).toBe(true)
  expect(p).toBeTruthy()
})

test("a message speaks the language of the phone it arrives on, else the person's", async () => {
  const elena = await home(), pc = await second(elena), german = await register(elena, "de", "de"), plain = await register(pc, "it")
  await evening(elena)
  const title = async (b: typeof german, name: string) => ((await b.open(sent.find((r) => r.url.endsWith(name))!.clone())).notification as { title: string; lang: string })
  expect(await title(german, "de")).toMatchObject({ title: "1 Pflanze zu prüfen", lang: "de" })
  expect(await title(plain, "it")).toMatchObject({ title: "1 pianta da controllare", lang: "it" })
})
