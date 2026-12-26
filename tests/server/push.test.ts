import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import worker from "../../server/index.ts"
import { call, HOST } from "./call.ts"
import { home, person, post } from "./people.ts"

/** Every request that left for a push service. */
let sent: Request[] = [], answer = 201
beforeEach(() => {
  sent = []; answer = 201
  vi.spyOn(globalThis, "fetch").mockImplementation(async (to, init) => { sent.push(new Request(to as string, init)); return new Response(null, { status: answer }) })
})
afterEach(() => { vi.restoreAllMocks() })

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")
const bytes = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0))

/** A browser that can really open the messages it gets. */
async function browser(name: string) {
  const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair
  const pub = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer), auth = crypto.getRandomValues(new Uint8Array(16))
  const hkdf = async (salt: Uint8Array, key: Uint8Array, info: Uint8Array, length: number) =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info } as never, await crypto.subtle.importKey("raw", key, "HKDF", false, ["deriveBits"]), length * 8))
  const text = (s: string) => new TextEncoder().encode(s)
  return {
    subscription: { endpoint: `https://push.example/${name}`, keys: { p256dh: b64(pub), auth: b64(auth) } },
    async open(r: Request): Promise<Record<string, any>> {
      const body = new Uint8Array(await r.arrayBuffer()), salt = body.slice(0, 16), theirs = body.slice(21, 21 + body[20]!), sealed = body.slice(21 + body[20]!)
      const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []) } as never, pair.privateKey, 256))
      const key = await hkdf(auth, secret, new Uint8Array([...text("WebPush: info\0"), ...pub, ...theirs]), 32)
      const aes = await crypto.subtle.importKey("raw", await hkdf(salt, key, text("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["decrypt"])
      const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: await hkdf(salt, key, text("Content-Encoding: nonce\0"), 12) }, aes, sealed))
      return JSON.parse(new TextDecoder().decode(plain.slice(0, plain.lastIndexOf(2)))) as Record<string, any>
    },
  }
}
const put = (body: unknown, cookie = "") => call("/api/push", { method: "PUT", body: JSON.stringify(body), headers: { "content-type": "application/json", cookie } })
async function at(iso: string): Promise<void> {
  const scheduledTime = new Date(iso)
  vi.setSystemTime(scheduledTime)
  await worker.scheduled(createScheduledController({ scheduledTime, cron: "*/30 * * * *" }), env)
}
const left = async () => (await env.DB.prepare("SELECT endpoint FROM push ORDER BY endpoint").all<{ endpoint: string }>()).results.map((r) => r.endpoint.split("/").pop())

test("at the chosen time the phone gets a message it can open, signed by us, and no person's name in it", async () => {
  const elena = await home(), phone = await browser("elena")
  expect((await put(phone.subscription, elena)).status).toBe(200)
  await at("2027-04-13T16:00:00Z")
  expect(sent).toHaveLength(0)
  await at("2027-04-13T16:30:00Z")
  expect(sent.map((r) => r.url)).toEqual(["https://push.example/elena"])

  const [r] = sent, said = await phone.open(r!.clone())
  expect(said).toMatchObject({ web_push: 8030, mutable: true, notification: { title: "Un'occhiata alle piante?", body: "L'ora che hai scelto: 18:30", lang: "it", navigate: `${HOST}/`, app_badge: "1", data: { count: 1, sent: Date.parse("2027-04-13T16:30:00Z") } } })
  expect(JSON.stringify(said)).not.toContain("Elena")
  expect(r!.headers.get("urgency")).toBe("high")
  expect(r!.headers.get("ttl")).toBe(String(6 * 3600))

  const [, head, claims, signature] = /t=([\w-]+)\.([\w-]+)\.([\w-]+)/.exec(r!.headers.get("authorization")!)!
  expect(JSON.parse(new TextDecoder().decode(bytes(claims!)))).toMatchObject({ aud: "https://push.example", sub: HOST })
  const ours = await crypto.subtle.importKey("raw", bytes(env.VAPID_PUBLIC), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"])
  expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, ours, bytes(signature!), new TextEncoder().encode(`${head}.${claims}`))).toBe(true)
})

test("one a day, even when two runs overlap, and again the next day", async () => {
  const elena = await home()
  await put((await browser("elena")).subscription, elena)
  await Promise.all([at("2027-04-13T16:30:00Z"), at("2027-04-13T16:30:00Z")])
  await at("2027-04-13T17:00:00Z")
  expect(sent).toHaveLength(1)
  await at("2027-04-14T16:30:00Z")
  expect(sent).toHaveLength(2)
})

test("everyone at their own time and in their own language, on each of their devices", async () => {
  const elena = await home(), bruno = await person(elena), phone = await browser("bruno-phone")
  await put((await browser("elena")).subscription, elena)
  await put(phone.subscription, bruno)
  await put((await browser("bruno-pc")).subscription, bruno)
  await env.DB.prepare("UPDATE member SET remind_at = '08:00', lang = 'de' WHERE name = 'Bruno'").run()
  await at("2027-04-14T06:00:00Z")
  expect(sent.map((r) => r.url.split("/").pop()).sort()).toEqual(["bruno-pc", "bruno-phone"])
  expect((await phone.open(sent.find((r) => r.url.endsWith("phone"))!)).notification).toMatchObject({ lang: "de", body: expect.stringContaining("08:00") })
})

test("nobody is reminded who does not want it or was removed", async () => {
  const elena = await home(), bruno = await person(elena)
  await put((await browser("elena")).subscription, elena)
  await put((await browser("bruno")).subscription, bruno)
  await env.DB.batch([env.DB.prepare("UPDATE member SET remind = 0 WHERE name = 'Elena'"), env.DB.prepare("UPDATE member SET removed = 1 WHERE name = 'Bruno'")])
  await at("2027-04-13T16:30:00Z")
  expect(sent).toHaveLength(0)
})

test.each([404, 410])("a phone that is gone (%i) is forgotten, the others are not", async (status) => {
  const elena = await home()
  await put((await browser("old")).subscription, elena)
  await put((await browser("new")).subscription, elena)
  vi.mocked(fetch).mockImplementation(async (to) => new Response(null, { status: String(to instanceof Request ? to.url : to).endsWith("old") ? status : 201 }))
  await at("2027-04-13T16:30:00Z")
  expect(await left()).toEqual(["new"])
})

test("when the push service is down, the next run tries again, only where it failed", async () => {
  const elena = await home()
  await put((await browser("elena")).subscription, elena)
  answer = 500
  await at("2027-04-13T16:30:00Z")
  vi.mocked(fetch).mockRejectedValueOnce(new Error("no answer"))
  await at("2027-04-13T17:00:00Z")
  expect(await left()).toEqual(["elena"])
  answer = 201; sent = []
  await at("2027-04-13T17:30:00Z")
  await at("2027-04-13T18:00:00Z")
  expect(sent).toHaveLength(1)
})

test("one broken registration does not stop the others", async () => {
  const elena = await home()
  await put((await browser("a-broken")).subscription, elena)
  await put((await browser("b-good")).subscription, elena)
  await env.DB.prepare("UPDATE push SET p256dh = 'AAAA' WHERE endpoint LIKE '%broken'").run()
  await at("2027-04-13T16:30:00Z")
  expect(sent.map((r) => r.url)).toEqual(["https://push.example/b-good"])
})

test("a phone registers for who is on it now, and can be taken off", async () => {
  const elena = await home(), bruno = await person(elena), { subscription } = await browser("shared")
  await put(subscription, elena)
  await put(subscription, bruno)
  expect(await env.DB.prepare("SELECT m.name FROM push p JOIN member m ON m.id = p.member").all().then((r) => r.results)).toEqual([{ name: "Bruno" }])
  const off = (cookie: string) => call("/api/push", { method: "DELETE", body: JSON.stringify({ endpoint: subscription.endpoint }), headers: { cookie } })
  await off(elena)
  expect(await left()).toEqual(["shared"])
  await off(bruno)
  expect(await left()).toEqual([])
})

test("only who is in can register, and only a real registration", async () => {
  const elena = await home(), { subscription } = await browser("x")
  expect((await put(subscription)).status).toBe(401)
  expect((await call("/api/push", { headers: { cookie: elena } }).then((r) => r.json()))).toEqual({ key: env.VAPID_PUBLIC })
  for (const wrong of [{}, { ...subscription, endpoint: "http://push.example/x" }, { ...subscription, endpoint: 5 }, { ...subscription, keys: null }, { ...subscription, keys: { p256dh: "AAAA", auth: subscription.keys.auth } }, { ...subscription, keys: { p256dh: subscription.keys.p256dh, auth: "%" } }])
    expect((await put(wrong, elena)).status).toBe(400)
  expect(await left()).toEqual([])
  expect((await post("/api/push", subscription, elena)).status).toBe(404)
})

test("a run that is cut short leaves the others for the next one", async () => {
  const elena = await home()
  for (const name of ["a", "b", "c"]) await put((await browser(name)).subscription, elena)
  vi.mocked(fetch).mockImplementation((to) => { sent.push(new Request(to as string)); return new Promise(() => {}) })
  void at("2027-04-13T16:30:00Z")
  await vi.waitFor(() => { expect(sent).toHaveLength(1) })
  // a service that never answers is given up, so that it cannot hold back the others at every run
  expect(vi.mocked(fetch).mock.lastCall![1]!.signal).toBeInstanceOf(AbortSignal)
  await new Promise((r) => setTimeout(r, 100))
  expect((await env.DB.prepare("SELECT count(*) AS n FROM push WHERE reminded IS NULL").first<{ n: number }>())!.n).toBe(2)
})
