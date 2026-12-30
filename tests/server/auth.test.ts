import { env } from "cloudflare:workers"
import { expect, test, vi } from "vitest"
import { call, HOST } from "./call.ts"
import { cookieOf, DAY, home, invite, me, MINUTE, person, post, SETUP } from "./people.ts"

const later = (ms: number) => vi.setSystemTime(Date.now() + ms)

test("only the setup code creates the home, once", async () => {
  const wrong = await post("/api/home", { setup: "not-the-setup-code-at-all", name: "Paolo", device: "Android" })
  expect(wrong.status).toBe(403)
  expect(wrong.headers.get("set-cookie")).toBeNull()

  const r = await post("/api/home", { setup: SETUP, name: " Elena ", device: "Android" })
  expect(r.status).toBe(200)
  expect(await me(cookieOf(r))).toMatchObject({ name: "Elena", role: "adult" })

  expect((await post("/api/home", { setup: SETUP, name: "Paolo", device: "Android" })).status).toBe(409)
})

test("without a session nobody is anybody, and the app learns if a home exists", async () => {
  const before = await call("/api/me")
  expect(before.status).toBe(401)
  expect(await before.json()).toEqual({ error: "signed-out", home: false })
  await home()
  expect(await me("s=made-up")).toEqual({ error: "signed-out", home: true })
})

test("the session cookie cannot be read by scripts and lasts a year", async () => {
  const r = await post("/api/home", { setup: SETUP, name: "Elena", device: "Android" })
  const parts = r.headers.get("set-cookie")!.split("; ")
  expect(parts[0]).toMatch(/^s=[\w-]{43}$/)
  expect(parts.slice(1).sort()).toEqual(["HttpOnly", "Max-Age=31536000", "Path=/", "SameSite=Lax", "Secure"])
})

test("only an adult can invite", async () => {
  const elena = await home()
  const paolo = await person(elena, "Paolo", "young")
  expect((await post("/api/invite", { name: "Marta", role: "adult" })).status).toBe(401)
  expect((await post("/api/invite", { name: "Marta", role: "adult" }, paolo)).status).toBe(403)
  expect((await post("/api/invite", { name: "Marta", role: "owner" }, elena)).status).toBe(400)
})

test("the invitation gives a link on the app's own address, for 7 days", async () => {
  const r = await post("/api/invite", { name: "Bruno", role: "adult" }, await home())
  const { link, expires } = (await r.json()) as { link: string; expires: number }
  expect(link).toMatch(new RegExp(`^${HOST}/i/[\\w-]{43}$`))
  expect(expires).toBe(Date.parse("2027-04-20T16:00:00Z"))
})

test("looking at an invitation does not use it, joining does", async () => {
  const token = await invite(await home())
  for (let i = 0; i < 3; i++) {
    const r = await call(`/api/invite/${token}`)
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ from: "Elena", name: "Bruno", family: null })
  }
  const joined = await post("/api/join", { invite: token, name: "Bruno B", device: "iPhone" })
  expect(joined.status).toBe(200)
  expect(await me(cookieOf(joined))).toMatchObject({ name: "Bruno B", role: "adult" })

  const again = await post("/api/join", { invite: token, name: "Marta", device: "iPhone" })
  expect(again.status).toBe(410)
  expect(await again.json()).toEqual({ error: "invite-used" })
  expect((await call(`/api/invite/${token}`)).status).toBe(410)
})

test("two people opening the same invitation at once: one gets in", async () => {
  const token = await invite(await home())
  const all = await Promise.all(["Bruno", "Marta", "Paolo"].map((name) => post("/api/join", { invite: token, name, device: "iPhone" })))
  expect(all.map((r) => r.status).sort()).toEqual([200, 410, 410])
  const { n } = (await env.DB.prepare("SELECT count(*) n FROM member").first<{ n: number }>())!
  expect(n).toBe(2)
})

test("an invitation stops after 7 days", async () => {
  const token = await invite(await home())
  later(7 * DAY - 1000)
  expect((await call(`/api/invite/${token}`)).status).toBe(200)
  later(2000)
  expect((await call(`/api/invite/${token}`)).status).toBe(410)
  const r = await post("/api/join", { invite: token, name: "Bruno", device: "iPhone" })
  expect(r.status).toBe(410)
  expect(await r.json()).toEqual({ error: "invite-expired" })
})

test("an invitation nobody made is unknown", async () => {
  await home()
  expect((await call("/api/invite/made-up")).status).toBe(404)
  expect((await post("/api/join", { invite: "made-up", name: "Marta", device: "iPhone" })).status).toBe(404)
})

test("the invited role is the one the adult chose, not one the guest asks for", async () => {
  const token = await invite(await home(), "Paolo", "young")
  const r = await post("/api/join", { invite: token, name: "Paolo", role: "adult", device: "iPhone" })
  expect(await me(cookieOf(r))).toMatchObject({ role: "young" })
})

test("after 10 wrong setup codes even the right one waits 10 minutes", async () => {
  // all together, as a program would try them
  const wrong = await Promise.all(Array.from({ length: 14 }, (_, i) => post("/api/home", { setup: `wrong-code-number-${i}`, name: "X", device: "" })))
  expect(wrong.filter((r) => r.status === 403)).toHaveLength(10)
  expect(wrong.filter((r) => r.status === 429)).toHaveLength(4)
  later(9 * MINUTE)
  expect((await post("/api/home", { setup: SETUP, name: "Elena", device: "" })).status).toBe(429)
  later(2 * MINUTE)
  expect((await post("/api/home", { setup: SETUP, name: "Elena", device: "" })).status).toBe(200)
})

test("a right code does not count as a wrong try", async () => {
  await home()
  for (let i = 0; i < 12; i++) expect((await post("/api/home", { setup: SETUP, name: "Elena", device: "" })).status).toBe(409)
})

test("a setup code that is too short never opens, and says why", async () => {
  const code = env.SETUP_CODE
  try {
    for (const short of ["short-code-1234", ""]) {
      env.SETUP_CODE = short
      const r = await post("/api/home", { setup: short, name: "Elena", device: "" })
      expect(r.status).toBe(403)
      expect(await r.json()).toEqual({ error: "setup-short" })
    }
  } finally { env.SETUP_CODE = code }
})

test("each person keeps the language of their phone", async () => {
  const elena = await home()
  expect(await me(elena)).toMatchObject({ lang: "it" })
  for (const [lang, kept] of [["de", "de"], ["zh-TW", "zh-Hant"], ["tlh", "en"]]) {
    const r = await post("/api/join", { invite: await invite(elena), name: "Marta", device: "iPhone", lang })
    expect(await me(cookieOf(r))).toMatchObject({ lang: kept })
  }
})

test("names are needed, trimmed and kept short; broken requests are refused", async () => {
  for (const name of ["", "   ", undefined, 7, "x".repeat(41)]) expect((await post("/api/home", { setup: SETUP, name, device: "" })).status).toBe(400)
  expect((await call("/api/home", { method: "POST", body: "{not json" })).status).toBe(400)
  expect((await call("/api/home", { method: "POST", body: "null" })).status).toBe(400)
})

test("another website cannot act for someone who is signed in", async () => {
  const elena = await home()
  expect((await post("/api/invite", { name: "Marta", role: "adult" }, elena, { origin: "https://elsewhere.test" })).status).toBe(403)
  expect((await post("/api/invite", { name: "Marta", role: "adult" }, elena, { origin: HOST })).status).toBe(200)
})

test("the session is renewed by use and ends after a year without", async () => {
  const elena = await home()
  later(DAY - MINUTE)
  expect((await call("/api/me", { headers: { cookie: elena } })).headers.get("set-cookie")).toBeNull()
  later(2 * MINUTE)
  const renewed = await call("/api/me", { headers: { cookie: elena } })
  expect(renewed.headers.get("set-cookie")).toContain(`${elena}; `)
  expect(renewed.headers.get("set-cookie")).toContain("Max-Age=31536000")
  later(364 * DAY)
  expect(await me(elena)).toMatchObject({ name: "Elena" })
  later(366 * DAY)
  expect((await call("/api/me", { headers: { cookie: elena } })).status).toBe(401)
})

test("signing out ends the session on the server too", async () => {
  const elena = await home()
  const r = await post("/api/leave", {}, elena)
  expect(r.headers.get("set-cookie")).toMatch(/^s=; .*Max-Age=0/)
  expect((await call("/api/me", { headers: { cookie: elena } })).status).toBe(401)
})

test("a removed person is out at once", async () => {
  const elena = await home()
  const bruno = await person(elena)
  await env.DB.prepare("UPDATE member SET removed = 1 WHERE name = 'Bruno'").run()
  expect((await call("/api/me", { headers: { cookie: bruno } })).status).toBe(401)
})

test("nothing that opens the door is written in clear in the database", async () => {
  const elena = await home()
  const token = await invite(elena)
  const bruno = await person(elena, "Marta")
  const { results: tables } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite%'").all<{ name: string }>()
  expect(tables.map((t) => t.name)).toEqual(expect.arrayContaining(["session", "invite", "member"]))
  let all = ""
  for (const t of tables) all += JSON.stringify((await env.DB.prepare(`SELECT * FROM "${t.name}"`).all()).results)
  expect(all).toContain("Elena")
  for (const secret of [token, elena.slice(2), bruno.slice(2), SETUP]) expect(all).not.toContain(secret)
})

test("the invitations of someone who was removed no longer work", async () => {
  const elena = await home(), bruno = await person(elena), link = await invite(bruno, "Bruno again")
  await env.DB.prepare("UPDATE member SET removed = 1 WHERE name = 'Bruno'").run()
  expect((await call(`/api/invite/${link}`)).status).toBe(404)
  expect((await post("/api/join", { invite: link, name: "Bruno again", device: "iPhone" })).status).toBe(404)
  // nor when they are back, and young: only an adult invites
  await env.DB.prepare("UPDATE member SET removed = 0, role = 'young' WHERE name = 'Bruno'").run()
  expect((await call(`/api/invite/${link}`)).status).toBe(404)
})
