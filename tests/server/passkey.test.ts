import { env } from "cloudflare:workers"
import { expect, test, vi } from "vitest"
import { newPhone, type Phone } from "./phone.ts"
import { cookieOf, home, me, MINUTE, person, post } from "./people.ts"

interface Options { challenge: string; rp?: { id: string }; rpId?: string; authenticatorSelection?: object; userVerification?: string; excludeCredentials?: { id: string }[]; allowCredentials?: unknown[] }
const ask = async (path: "new" | "ask", cookie = "") => {
  const r = await post(`/api/passkey/${path}`, {}, cookie)
  expect(r.status).toBe(200)
  return (await r.json()) as Options
}
const enter = async (phone: Phone, by?: Parameters<Phone["get"]>[1]) => post("/api/passkey/enter", { answer: await phone.get(await ask("ask"), by), device: "Android" })
/** A person's phone with the fingerprint switched on. */
async function added(cookie: string): Promise<Phone> {
  const phone = await newPhone(), r = await post("/api/passkey/save", { answer: await phone.create(await ask("new", cookie)), device: "Android" }, cookie)
  expect(r.status).toBe(200)
  return phone
}
const refused = async (r: Response) => { expect([r.status, await r.json()]).toEqual([403, { error: "finger" }]); expect(r.headers.get("set-cookie")).toBeNull() }

test("the phone is asked for its own reader and a finger or a face", async () => {
  const elena = await home()
  expect(await ask("new", elena)).toMatchObject({ rp: { id: "vasetto.test" }, attestation: "none", authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" } })
  const options = await ask("ask")
  expect(options).toMatchObject({ rpId: "vasetto.test", userVerification: "required" })
  expect(options.allowCredentials ?? []).toEqual([])
})

test("a phone added by someone lets in that person, every time", async () => {
  const elena = await home(), bruno = await person(elena), phone = await added(bruno)
  await added(elena)
  for (let i = 0; i < 2; i++) {
    const r = await enter(phone)
    expect(r.status).toBe(200)
    expect(await me(cookieOf(r))).toMatchObject({ name: "Bruno" })
  }
})

test("nothing can be added without being in", async () => {
  await home()
  expect((await post("/api/passkey/new", {})).status).toBe(401)
  expect((await post("/api/passkey/save", { answer: await (await newPhone()).create({ challenge: "abcd" }) })).status).toBe(401)
})

test("the same phone is not added twice for one person", async () => {
  const elena = await home(), phone = await added(elena)
  expect((await ask("new", elena)).excludeCredentials).toMatchObject([{ id: phone.id }])
  await refused(await post("/api/passkey/save", { answer: await phone.create(await ask("new", elena)) }, elena))
})

test("a question is answered once, within 5 minutes, and by who it was asked to", async () => {
  const elena = await home(), bruno = await person(elena), phone = await added(elena)
  const once = await phone.get(await ask("ask"))
  expect((await post("/api/passkey/enter", { answer: once })).status).toBe(200)
  await refused(await post("/api/passkey/enter", { answer: once }))

  const late = await phone.get(await ask("ask"))
  vi.setSystemTime(Date.now() + 5 * MINUTE + 1000)
  await refused(await post("/api/passkey/enter", { answer: late }))

  await refused(await post("/api/passkey/save", { answer: await (await newPhone()).create(await ask("new", elena)) }, bruno))
  await refused(await post("/api/passkey/enter", { answer: await phone.get(await ask("new", elena)) }))
  await refused(await post("/api/passkey/save", { answer: await (await newPhone()).create(await ask("ask")) }, elena))
})

test("an answer made for another site, without a finger, or by another key is refused", async () => {
  const elena = await home(), phone = await added(elena)
  await refused(await enter(phone, { host: "vasetto.example" }))
  await refused(await enter(phone, { finger: false }))
  await refused(await post("/api/passkey/save", { answer: await (await newPhone()).create(await ask("new", elena), { finger: false }) }, elena))
  const thief = await newPhone(), answer = (await thief.get(await ask("ask"))) as Record<string, unknown>
  await refused(await post("/api/passkey/enter", { answer: { ...answer, id: phone.id, rawId: phone.id } }))
  await refused(await enter(thief))
})

test("nonsense is refused, not a crash", async () => {
  const elena = await home()
  for (const answer of [undefined, null, 7, "x", [], {}, { id: "x", response: {} }, { id: "x", response: { clientDataJSON: "%%%" } }, { id: 3, response: { clientDataJSON: btoa("null") } }]) {
    await refused(await post("/api/passkey/enter", { answer }))
    await refused(await post("/api/passkey/save", { answer }, elena))
  }
  const phone = await added(elena), answer = (await phone.get(await ask("ask"))) as { response: Record<string, string> }
  await refused(await post("/api/passkey/enter", { answer: { ...answer, response: { ...answer.response, authenticatorData: "AAAA" } } }))
})

test("someone removed at home cannot come back with their finger", async () => {
  const elena = await home(), bruno = await person(elena), phone = await added(bruno)
  await env.DB.prepare("UPDATE member SET removed = 1 WHERE name = 'Bruno'").run()
  await refused(await enter(phone))
})

test("switched off, it no longer lets in; only its owner can switch it off", async () => {
  const elena = await home(), bruno = await person(elena), phone = await added(bruno)
  expect((await post("/api/passkey/remove", { id: phone.id }, elena)).status).toBe(200)
  expect((await enter(phone)).status).toBe(200)
  expect((await post("/api/passkey/remove", { id: phone.id })).status).toBe(401)
  expect((await post("/api/passkey/remove", { id: phone.id }, bruno)).status).toBe(200)
  await refused(await enter(phone))
})

test("open questions cannot fill the database", async () => {
  await home()
  const all = []
  for (let i = 0; i < 11; i++) all.push(...(await Promise.all(Array.from({ length: 10 }, () => post("/api/passkey/ask", {})))).map((r) => r.status))
  expect(all.filter((s) => s === 200)).toHaveLength(100)
  expect(all.filter((s) => s === 429)).toHaveLength(10)
  vi.setSystemTime(Date.now() + 5 * MINUTE + 1000)
  await ask("ask")
  expect(await env.DB.prepare("SELECT count(*) AS n FROM challenge").first()).toEqual({ n: 1 })
})
