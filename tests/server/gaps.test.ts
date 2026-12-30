// Someone enters a family, or a phone is signed out, just while a door is being made or used: whoever closes doors sees it before or after, never in between.
import { env } from "cloudflare:workers"
import { beforeEach, expect, test } from "vitest"
import { call } from "./call.ts"
import { byFinger, enter, finger, isIn, meanwhile, messages, pinOf, saveFinger, usePin } from "./devices.ts"
import { idOf } from "./full.ts"
import { family, home, invite, person, post } from "./people.ts"
import { newPhone } from "./phone.ts"

const said = async (r: Response) => [r.status, (await r.json<{ error?: string }>()).error]
const has = async (table: string, where = "true") => (await env.DB.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${where}`).first<{ n: number }>())!.n
/** What Elena may hold of Bruno's. */
const HERS = '"by" IS NOT NULL'

let elena: string, bruno: string, b: string
beforeEach(async () => { elena = await home(); bruno = await person(elena); b = await idOf(bruno) })
/** Bruno makes a family where Elena is not. */
const away = () => family(bruno, "Mare")

test("a PIN is not made for someone who enters another family meanwhile, and the one they have stays", async () => {
  const own = await pinOf(bruno), did = meanwhile(/INSERT INTO pin/, away)
  expect(await said(await post("/api/pin", { member: b }, elena))).toEqual([403, "other-family"])
  expect([did(), await has("pin", HERS), (await usePin(own)).status]).toEqual([true, 0, 200])
})

test("a PIN that closes while someone types it lets nobody in", async () => {
  const pin = await pinOf(elena, b), did = meanwhile(/INSERT INTO session/, away)
  expect(await said(await usePin(pin))).toEqual([403, "pin-wrong"])
  expect([did(), await has("session", HERS)]).toEqual([true, 0])
})

test("a finger that closes while it is being asked for lets nobody in", async () => {
  const phone = await finger(await enter(await pinOf(elena, b))), did = meanwhile(/INSERT INTO session/, away)
  expect(await said(await byFinger(phone))).toEqual([403, "finger"])
  expect([did(), await has("session", HERS)]).toEqual([true, 0])
})

test("a device that is signed out meanwhile leaves nothing behind that opens", async () => {
  const phone = await newPhone(), tries: [string, (cookie: string) => Promise<Response>, [number, string]][] = [
    ["pin", (cookie) => post("/api/pin", {}, cookie), [401, "signed-out"]],
    ["passkey", (cookie) => saveFinger(cookie, phone), [403, "finger"]],
    ["push", (cookie) => messages(cookie, "taken"), [401, "signed-out"]],
    ["invite", (cookie) => post("/api/invite", { name: "Nora", role: "adult" }, cookie), [401, "signed-out"]],
  ]
  for (const [table, make, why] of tries) {
    // but for the PIN it came in with, which is spent
    const taken = await enter(await pinOf(elena, b)), there = () => has(table, table === "pin" ? "used IS NULL" : "true"), before = await there()
    const did = meanwhile(new RegExp(`INSERT INTO ${table} `), () => env.DB.prepare(`DELETE FROM session WHERE ${HERS}`).run())
    expect([table, await said(await make(taken))]).toEqual([table, why])
    expect([table, did(), await there() - before, await isIn(taken)]).toEqual([table, true, 0, false])
  }
  // nor does it take over an invitation that is there
  await invite(elena, "Marta")
  const taken = await enter(await pinOf(elena, b)), { hash } = (await env.DB.prepare("SELECT hash FROM invite").first<{ hash: string }>())!
  const did = meanwhile(/UPDATE invite/, () => env.DB.prepare(`DELETE FROM session WHERE ${HERS}`).run())
  expect(await said(await post("/api/invite", { again: hash }, taken))).toEqual([404, "invite-unknown"])
  expect([did(), await has("invite", `hash = '${hash}'`)]).toEqual([true, 1])
})

test("whoever is taken out of their only family while making one leaves none behind that nobody can open", async () => {
  const did = meanwhile(/INSERT INTO home/, () => call("/api/member", { method: "DELETE", body: JSON.stringify({ id: b }), headers: { cookie: elena } }))
  expect(await said(await post("/api/family", { name: "Mare", first: "Casa nostra" }, bruno))).toEqual([401, "signed-out"])
  expect([did(), await has("home"), await has("home", "name IS NOT NULL"), await has("member", `id = '${b}' AND removed = 0`)]).toEqual([true, 1, 0, 0])
})
