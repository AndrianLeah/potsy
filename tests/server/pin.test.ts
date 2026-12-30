import { env } from "cloudflare:workers"
import { expect, test, vi } from "vitest"
import { calledSql, pinSql } from "../../server/token.ts"
import { call } from "./call.ts"
import { MINUTE, cookieOf, family, home, me, person, post } from "./people.ts"

const later = (ms: number) => vi.setSystemTime(Date.now() + ms)
const use = (pin: string) => post("/api/pin/use", { pin, device: "Computer" })
async function pinOf(cookie: string, member?: string): Promise<string> {
  const r = await post("/api/pin", { member }, cookie)
  expect(r.status).toBe(200)
  return ((await r.json()) as { pin: string }).pin
}
const idOf = async (cookie: string) => ((await me(cookie)) as { id: string }).id

test("a PIN lets in the person it was made for, once", async () => {
  const elena = await home(), r = await post("/api/pin", {}, elena)
  const { pin, expires } = (await r.json()) as { pin: string; expires: number }
  expect(pin).toMatch(/^\d{6}$/)
  expect(expires).toBe(Date.parse("2027-04-13T16:15:00Z"))

  const entered = await use(pin)
  expect(entered.status).toBe(200)
  expect(await me(cookieOf(entered))).toMatchObject({ name: "Elena" })
  expect(cookieOf(entered)).not.toBe(elena)

  const again = await use(pin)
  expect(again.status).toBe(410)
  expect(await again.json()).toEqual({ error: "pin-used" })
})

test("two devices typing the same PIN at once: one gets in", async () => {
  const pin = await pinOf(await home())
  expect((await Promise.all([use(pin), use(pin), use(pin)])).map((r) => r.status).sort()).toEqual([200, 410, 410])
})

test("a PIN stops after 15 minutes", async () => {
  const elena = await home(), pin = await pinOf(elena)
  later(15 * MINUTE + 1000)
  const r = await use(pin)
  expect(r.status).toBe(410)
  expect(await r.json()).toEqual({ error: "pin-expired" })
  const next = await pinOf(elena)
  later(15 * MINUTE - 1000)
  expect((await use(next)).status).toBe(200)
})

test("a new PIN cancels the older one of the same person only", async () => {
  const elena = await home(), bruno = await person(elena)
  const old = await pinOf(elena), his = await pinOf(bruno), now = await pinOf(elena)
  expect((await use(old)).status).toBe(403)
  expect((await use(now)).status).toBe(200)
  expect((await use(his)).status).toBe(200)
})

test("spaces do not matter and zeros at the start count", async () => {
  const elena = await home(), id = await idOf(elena)
  const known = async () => env.DB.exec((await pinSql(id, "004217", Date.now())).replaceAll("\n", " "))
  await known()
  expect((await use("4217")).status).toBe(403)
  expect((await use("4217  ")).status).toBe(403)
  const spaced = await use(" 004 217 ")
  expect(spaced.status).toBe(200)
  expect(await idOf(cookieOf(spaced))).toBe(id)
  await known()
  expect((await use("004217")).status).toBe(200)
})

test("a young member makes one only for themself, an adult for everyone", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young")
  expect((await post("/api/pin", {})).status).toBe(401)
  expect(await me(cookieOf(await use(await pinOf(paolo))))).toMatchObject({ name: "Paolo" })
  expect(await me(cookieOf(await use(await pinOf(paolo, await idOf(paolo)))))).toMatchObject({ name: "Paolo" })
  expect((await post("/api/pin", { member: await idOf(elena) }, paolo)).status).toBe(403)
  expect(await me(cookieOf(await use(await pinOf(elena, await idOf(paolo)))))).toMatchObject({ name: "Paolo" })
  expect((await post("/api/pin", { member: "nobody" }, elena)).status).toBe(404)
})

test("a removed person's PIN opens nothing", async () => {
  const elena = await home(), bruno = await person(elena), pin = await pinOf(bruno), id = await idOf(bruno)
  await env.DB.prepare("UPDATE member SET removed = 1 WHERE id = ?").bind(id).run()
  expect((await use(pin)).status).toBe(410)
  expect((await post("/api/pin", { member: id }, elena)).status).toBe(404)
})

test("after 10 wrong tries even the right PIN waits, while whoever is in stays in", async () => {
  const elena = await home(), pin = await pinOf(elena)
  const wrong = Array.from({ length: 13 }, (_, i) => String(i).padStart(6, "0")).filter((p) => p !== pin)
  const answers = await Promise.all(wrong.map(use))
  expect(answers.filter((r) => r.status === 403)).toHaveLength(10)
  expect((await use(pin)).status).toBe(429)
  expect((await call("/api/me", { headers: { cookie: elena } })).status).toBe(200)
  later(10 * MINUTE + 1)
  expect((await use(pin)).status).toBe(200)
})

test("the PIN written from the owner's PC lets that person in", async () => {
  await person(await home(), "Zoë D'Amico")
  const [zoe] = (await env.DB.prepare(calledSql("Zoë d'amico")).all<{ id: string }>()).results
  await env.DB.exec((await pinSql(zoe!.id, "120934", Date.now())).replaceAll("\n", " "))
  expect(await me(cookieOf(await use("120934")))).toMatchObject({ name: "Zoë D'Amico" })
  await env.DB.exec((await pinSql("Nobody", "555555", Date.now())).replaceAll("\n", " "))
  expect((await use("555555")).status).toBe(403)
})

test("PINs are not written in clear", async () => {
  const pin = await pinOf(await home())
  expect(JSON.stringify((await env.DB.prepare("SELECT * FROM pin").all()).results)).not.toContain(pin)
})

test("with every device lost: who has this name, and in which families, so that of two with the same name the right one is chosen", async () => {
  const elena = await home(), nonni = await family(elena, "Nonni", { first: "Casa nostra" }), anna = await idOf(await person(elena, "Anna")), other = await idOf(await person(elena, "Anna", "young", nonni))
  const called = async (name: string) => (await env.DB.prepare(calledSql(name)).all()).results
  expect(await called("anna")).toEqual([{ id: anna, families: "Casa nostra" }, { id: other, families: "Nonni" }])
  expect(await called("Elena")).toEqual([{ id: await idOf(elena), families: "Casa nostra, Nonni" }])
  expect(await called("O'Hara")).toEqual([])
  await env.DB.prepare("UPDATE member SET removed = 1 WHERE id = ?").bind(other).run()
  expect(await called("Anna")).toHaveLength(1)
})
