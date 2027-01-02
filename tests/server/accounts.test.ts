import { applyD1Migrations, reset } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { expect, test, vi } from "vitest"
import type { Account, Exchange, Family } from "../../shared/types.ts"
import { call } from "./call.ts"
import { cookieOf, DAY, family, home, invite, me, of, person, post, second } from "./people.ts"

const account = async (cookie: string, at?: string) => (await me(cookie, at)) as Account
const idOf = async (cookie: string) => (await account(cookie)).id
const send = (method: string, path: string, body: unknown, cookie: string, at?: string) => call(path, { method, body: JSON.stringify(body), headers: { cookie, ...of(at) } })
const said = async (r: Response) => [r.status, (await r.json<{ error?: string }>()).error]
const sync = async (cookie: string, at?: string) => (await post("/api/sync", { since: 0, changes: [] }, cookie, of(at))).json<Exchange>()
const shown = async (cookie: string, at?: string) => (await call("/api/family", { headers: { cookie, ...of(at) } })).json<Family>()
const rows = async (sql: string) => (await env.DB.prepare(sql).all()).results

test("what was there before there were families becomes the first of them, and nothing is lost", async () => {
  await reset()
  await applyD1Migrations(env.DB, env.MIGRATIONS.filter((m) => m.name < "0016"))
  await applyD1Migrations(env.PHOTOS, env.PHOTO_MIGRATIONS.filter((m) => m.name < "0003"))
  await env.DB.batch([
    "UPDATE counter SET rev = 42",
    "INSERT INTO home (id, rev, town, lat, lon, tz, hardness, away_from, away_to, weather_at, copied, copied_rev, copied_head, photos, frost_last, frost_late, frost_first, looked, have, newest, newest_at) VALUES ('home', 7, 'Milano', 45.46, 9.19, 'Europe/Rome', 26.5, '2027-05-01', '2027-05-08', 11, 12, 40, 'abc', 3, 80, 95, 320, '2027-04-10', 'feed.green', '9.0.0', 13)",
    "INSERT INTO member (id, rev, name, role, lang, remind, remind_at, cold, removed) VALUES ('e', 2, 'Elena', 'adult', 'it', 1, '08:00', 0, 0), ('p', 3, 'Paolo', 'young', 'de', 0, '18:30', 1, 1)",
    "INSERT INTO session (hash, member, device, created, seen, expires) VALUES ('s', 'e', 'iPhone', 1, 2, 3)",
    "INSERT INTO pin (hash, member, created, expires, used) VALUES ('n', 'e', 1, 2, 3)",
    "INSERT INTO passkey (id, member, public_key, counter, transports, device, created, used, session) VALUES ('k', 'e', x'0102', 5, 'internal', 'iPhone', 1, 2, 's')",
    "INSERT INTO push (endpoint, member, p256dh, auth, origin, created, reminded, warned, later, session, lang) VALUES ('https://x', 'e', 'a', 'b', 'o', 1, '2027-04-12', 21, 22, 's', 'fr')",
    `INSERT INTO invite (hash, name, role, "by", created, expires, used, member) VALUES ('i', 'Bruno', 'adult', 'e', 1, 2, NULL, NULL)`,
    "INSERT INTO place (id, rev, name, kind, position) VALUES ('l', 4, 'Cucina', 'room', 1)",
    "INSERT INTO plant (id, rev, name, pot, place) VALUES ('t', 5, 'Basilico', 'small', 'l')",
    "INSERT INTO answer (id, rev, plant, member, kind, at) VALUES ('a', 6, 't', 'p', 'watered', 9)",
    "INSERT INTO weather (id, rev, et0, rain, radiation, tmin, tmax) VALUES ('2027-04-12', 8, 1, 2, 3, 4, 5)",
    "INSERT INTO warning (id, day, at) VALUES ('heat', 20000, 9)",
  ].map((sql) => env.DB.prepare(sql)))
  await env.PHOTOS.prepare("INSERT INTO photo (id, plant, at, member, small, full, copied, listed) VALUES ('f', 't', 9, 'e', x'ff', x'fe', 1, 1)").run()
  await Promise.all([applyD1Migrations(env.DB, env.MIGRATIONS), applyD1Migrations(env.PHOTOS, env.PHOTO_MIGRATIONS)])

  expect(await rows("SELECT * FROM person ORDER BY id")).toEqual([{ id: "e", name: "Elena", lang: "it", picture: null }, { id: "p", name: "Paolo", lang: "de", picture: null }])
  expect(await rows("SELECT * FROM member ORDER BY id")).toEqual([
    { home: "home", id: "e", rev: 2, name: "Elena", role: "adult", remind: 1, remind_at: "08:00", cold: 0, removed: 0 },
    { home: "home", id: "p", rev: 3, name: "Paolo", role: "young", remind: 0, remind_at: "18:30", cold: 1, removed: 1 },
  ])
  expect(await rows("SELECT * FROM home")).toEqual([{
    id: "home", rev: 7, name: null, town: "Milano", lat: 45.46, lon: 9.19, tz: "Europe/Rome", hardness: 26.5, away_from: "2027-05-01", away_to: "2027-05-08", weather_at: 11, weather_tried: 11,
    copied: 12, photos: 3, frost_last: 80, frost_late: 95, frost_first: 320, looked: "2027-04-10", have: "feed.green", newest: "9.0.0", newest_at: 13, hours: null, removed: 0,
  }])
  expect(await rows("SELECT * FROM counter")).toEqual([{ rev: 42, copied_rev: 40, copied_head: "abc" }])
  expect(await rows("SELECT * FROM session")).toEqual([{ hash: "s", person: "e", device: "iPhone", created: 1, seen: 2, expires: 3, by: null }])
  expect(await rows("SELECT * FROM pin")).toEqual([{ hash: "n", person: "e", created: 1, expires: 2, used: 3, by: null }])
  expect(await rows("SELECT id, person, hex(public_key) AS key, counter, transports, device, created, used, session, \"by\" FROM passkey")).toEqual([{ id: "k", person: "e", key: "0102", counter: 5, transports: "internal", device: "iPhone", created: 1, used: 2, session: "s", by: null }])
  expect(await rows("SELECT * FROM push")).toEqual([{ endpoint: "https://x", person: "e", p256dh: "a", auth: "b", origin: "o", created: 1, session: "s", lang: "fr" }])
  expect(await rows("SELECT * FROM told")).toEqual([{ endpoint: "https://x", home: "home", reminded: "2027-04-12", warned: 21, later: 22 }])
  expect(await rows("SELECT * FROM invite")).toEqual([{ hash: "i", home: "home", name: "Bruno", role: "adult", by: "e", held: null, created: 1, expires: 2, used: null, person: null }])
  for (const [table, id] of [["place", "l"], ["plant", "t"], ["answer", "a"], ["weather", "2027-04-12"], ["warning", "heat"]]) expect(await rows(`SELECT home, id FROM ${table}`)).toEqual([{ home: "home", id }])
  expect((await env.PHOTOS.prepare("SELECT id, home, hex(small) AS small, copied, listed FROM photo").all()).results).toEqual([{ id: "f", home: "home", small: "FF", copied: 1, listed: 1 }])
  expect(await rows("PRAGMA foreign_key_check")).toEqual([])

  // what a device was told leaves with it
  await env.DB.prepare("DELETE FROM push").run()
  expect(await rows("SELECT * FROM told")).toEqual([])
})

test("whoever has an account makes one more family, and is an adult in it", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young"), nonni = await family(paolo, "Nonni")
  expect(await account(paolo, nonni)).toMatchObject({ name: "Paolo", role: "adult", home: nonni, families: [{ id: "home", name: null, role: "young" }, { id: nonni, name: "Nonni", role: "adult" }] })
  // where they were, nothing changes; and nobody else is in the new one
  expect(await account(paolo)).toMatchObject({ role: "young", home: "home" })
  expect((await account(elena)).families.map((f) => f.id)).toEqual(["home"])
  expect(await said(await post("/api/invite", { name: "Marta", role: "adult" }, paolo))).toEqual([403, "adults-only"])
  expect((await post("/api/invite", { name: "Marta", role: "adult" }, paolo, of(nonni))).status).toBe(200)

  expect(await said(await post("/api/family", { name: "Nonni" }))).toEqual([401, "signed-out"])
  expect(await said(await post("/api/family", { name: "  " }, paolo))).toEqual([400, "name"])
})

test("a family one is not in answers nothing, and signs nobody out", async () => {
  const elena = await home(), bruno = await person(elena), nonni = await family(elena)
  for (const at of [nonni, "made-up"]) expect(await said(await post("/api/sync", { since: 0, changes: [] }, bruno, of(at)))).toEqual([403, "not-in-family"])
  expect(await said(await post("/api/sync", { since: 0, changes: [] }, "", of(nonni)))).toEqual([401, "signed-out"])
  // who they are, they still hear, and in which family they can go on
  expect(await account(bruno, nonni)).toMatchObject({ name: "Bruno", home: "home", families: [{ id: "home" }] })
})

test("someone who is not in the first family has a whole account too", async () => {
  const elena = await home(), nonni = await family(elena), anna = await person(elena, "Anna", "adult", nonni)
  expect(await account(anna)).toMatchObject({ name: "Anna", role: "adult", home: nonni, families: [{ id: nonni }] })
  // without saying a family: a PIN of one's own, a phone for messages, a finger, one more family, and the way out
  const again = await second(anna)
  expect((await account(again)).home).toBe(nonni)
  expect((await call("/api/push", { headers: { cookie: anna } })).status).toBe(200)
  expect((await post("/api/passkey/new", {}, anna)).status).toBe(200)
  await family(anna, "Mare")
  expect((await post("/api/leave", {}, anna)).status).toBe(200)
  expect((await call("/api/me", { headers: { cookie: anna } })).status).toBe(401)
})

test("the people of the open family come along with a switch, with their role and reminders", async () => {
  const elena = await home(), bruno = await person(elena), paolo = await person(elena, "Paolo", "young"), [b, p] = [await idOf(bruno), await idOf(paolo)]
  await post("/api/changes", { changes: [{ table: "member", id: b, set: { remind_at: "08:00", cold: 0 } }] }, bruno)
  const elsewhere = await family(bruno, "Mare"), anna = await person(bruno, "Anna", "adult", elsewhere)

  const nonni = await family(elena, "Nonni", { people: [b, p, await idOf(anna), "made-up"] })
  expect(await account(bruno, nonni)).toMatchObject({ role: "adult", home: nonni, remind_at: "08:00" })
  expect(await account(paolo, nonni)).toMatchObject({ role: "young", home: nonni })
  // she is not in the family Elena has open
  expect((await account(anna)).families.map((f) => f.id)).toEqual([elsewhere])
  expect(await rows(`SELECT name, cold FROM member WHERE home = '${nonni}' ORDER BY name`)).toEqual([{ name: "Bruno", cold: 0 }, { name: "Elena", cold: 1 }, { name: "Paolo", cold: 1 }])
  expect(await said(await post("/api/family", { name: "Nonni", people: "all" }, elena))).toEqual([400, "broken"])
})

test("the first family gets its name with the second, or later, from an adult", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young")
  expect((await sync(elena)).rows.home[0]).toMatchObject({ id: "home", name: null })
  await family(paolo, "Sua", { first: "Presa" })
  expect((await sync(elena)).rows.home[0]).toMatchObject({ name: null })
  const nonni = await family(elena, "Nonni", { first: "Casa nostra" })
  expect((await sync(elena)).rows.home).toMatchObject([{ id: "home", name: "Casa nostra" }])
  // one that has a name keeps it
  await family(elena, "Mare", { first: "Altro" })
  expect((await sync(elena)).rows.home[0]).toMatchObject({ name: "Casa nostra" })

  expect((await send("PUT", "/api/family", { name: "I nonni" }, elena, nonni)).status).toBe(200)
  expect((await account(elena)).families.map((f) => f.name)).toEqual(["Casa nostra", "I nonni", "Mare"])
  expect(await said(await send("PUT", "/api/family", { name: "X" }, paolo))).toEqual([403, "adults-only"])
  expect(await said(await send("PUT", "/api/family", { name: "" }, elena))).toEqual([400, "name"])
})

test("a new family knows of the server what the others know", async () => {
  const elena = await home()
  await env.DB.prepare("UPDATE home SET copied = 5, photos = 81, newest = '99.0.0', newest_at = 6, town = 'Milano'").run()
  const nonni = await family(elena)
  expect(await rows(`SELECT copied, photos, newest, newest_at, town, removed FROM home WHERE id = '${nonni}'`)).toEqual([{ copied: 5, photos: 81, newest: "99.0.0", newest_at: 6, town: null, removed: 0 }])
})

test("an invitation says for which family it is, and whoever has an account joins with it", async () => {
  const elena = await home(), bruno = await person(elena), nonni = await family(elena, "Nonni"), token = await invite(elena, "Il Bruno", "young", nonni)
  expect(await (await call(`/api/invite/${token}`)).json()).toEqual({ from: "Elena", name: "Il Bruno", family: "Nonni" })

  const joined = await post("/api/join", { invite: token }, bruno)
  expect(joined.status).toBe(200)
  expect(await joined.json()).toEqual({ id: await idOf(bruno), home: nonni })
  expect(joined.headers.get("set-cookie")).toBeNull()
  expect(await account(bruno, nonni)).toMatchObject({ name: "Bruno", role: "young", home: nonni })
  expect(await account(bruno)).toMatchObject({ role: "adult", home: "home" })
  expect(await rows("SELECT name FROM person ORDER BY name")).toEqual([{ name: "Bruno" }, { name: "Elena" }])
})

test("someone who is in already does not spend the invitation, nor change role", async () => {
  const elena = await home(), token = await invite(elena, "Marta", "young")
  expect(await said(await post("/api/join", { invite: token }, elena))).toEqual([409, "already-in"])
  expect(await account(elena)).toMatchObject({ role: "adult" })
  expect((await call(`/api/invite/${token}`)).status).toBe(200)
})

test("asked twice because the network took the answer away, it is done once", async () => {
  const elena = await home(), bruno = await person(elena), id = crypto.randomUUID()
  expect([await family(elena, "Nonni", { id }), await family(elena, "Nonni", { id })]).toEqual([id, id])
  expect((await account(elena)).families.map((f) => f.name)).toEqual([null, "Nonni"])
  // the number is the phone's to choose, but not that of others, nor just anything
  expect(await said(await post("/api/family", { name: "Mia", id }, bruno))).toEqual([400, "broken"])
  for (const odd of ["home", "x", 7]) expect(await said(await post("/api/family", { name: "Mia", id: odd }, bruno))).toEqual([400, "broken"])
  const token = await invite(elena, "Bruno", "young", id)
  for (let i = 0; i < 2; i++) expect(await (await post("/api/join", { invite: token }, bruno)).json()).toEqual({ id: await idOf(bruno), home: id })
  expect(await said(await post("/api/join", { invite: token }, await person(elena, "Marta")))).toEqual([410, "invite-used"])
  // nor is it a way back for someone taken out since
  await send("DELETE", "/api/member", { id: await idOf(bruno) }, elena, id)
  expect(await said(await post("/api/join", { invite: token }, bruno))).toEqual([410, "invite-used"])
})

test("an invitation says which family it is only to someone who is in it already", async () => {
  const elena = await home(), bruno = await person(elena), nonni = await family(elena, "Nonni"), seen = async (token: string, cookie?: string) => ((await (await call(`/api/invite/${token}`, cookie ? { headers: { cookie } } : {})).json()) as { in?: string }).in
  const his = await invite(elena, "Bruno", "adult", nonni)
  expect([await seen(his), await seen(his, bruno), await seen(his, elena)]).toEqual([undefined, undefined, nonni])
  await post("/api/join", { invite: his }, bruno)
  const next = await invite(bruno, "Marta", "adult", nonni)
  expect((await send("DELETE", "/api/member", { id: await idOf(elena) }, bruno, nonni)).status).toBe(200)
  expect([await seen(next, bruno), await seen(next, elena)]).toEqual([nonni, undefined])
})

test("a link already used still opens the family for the one who used it, while they are in", async () => {
  const elena = await home(), bruno = await person(elena), marta = await person(elena, "Marta"), nonni = await family(elena, "Nonni"), link = await invite(elena, "Il Bruno", "young", nonni)
  const open = async (cookie = "") => { const r = await call(`/api/invite/${link}`, { headers: { cookie } }); return [r.status, await r.json()] }, used = [410, { error: "invite-used" }], his = [200, { from: "Elena", name: "Il Bruno", family: "Nonni", in: nonni }]
  await post("/api/join", { invite: link }, bruno)
  expect(await open(bruno)).toEqual(his)
  // also for someone who is in with another one, the link of someone else is spent
  expect(await Promise.all([open(), open(marta), open(elena)])).toEqual([used, used, used])
  // its week and whoever sent it do not matter to someone who is in
  vi.setSystemTime(Date.now() + 8 * DAY)
  const anna = await person(elena, "Anna", "adult", nonni)
  await send("DELETE", "/api/member", { id: await idOf(elena) }, anna, nonni)
  expect(await open(bruno)).toEqual(his)
  expect(await (await post("/api/join", { invite: link }, bruno)).json()).toEqual({ id: await idOf(bruno), home: nonni })
  expect(await open(marta)).toEqual([404, { error: "invite-unknown" }])

  // in the bin it opens nothing, nor for someone who is out
  await send("DELETE", "/api/family", {}, anna, nonni)
  expect(await open(bruno)).toEqual([404, { error: "invite-unknown" }])
  expect(await said(await post("/api/join", { invite: link }, bruno))).toEqual([404, "invite-unknown"])
  await post("/api/family/back", { id: nonni }, anna)
  await send("DELETE", "/api/member", { id: await idOf(bruno) }, anna, nonni)
  expect(await open(bruno)).toEqual([404, { error: "invite-unknown" }])
})

test("someone who was taken out comes back with the role of the invitation", async () => {
  const elena = await home(), nonni = await family(elena), bruno = await person(elena, "Bruno", "adult"), id = await idOf(bruno)
  expect((await post("/api/join", { invite: await invite(elena, "Bruno", "adult", nonni) }, bruno)).status).toBe(200)
  expect((await send("DELETE", "/api/member", { id }, elena, nonni)).status).toBe(200)
  // out of that one, and in the other as before
  expect((await account(bruno)).families.map((f) => f.id)).toEqual(["home"])
  expect((await post("/api/join", { invite: await invite(elena, "Bruno", "young", nonni) }, bruno)).status).toBe(200)
  expect(await account(bruno, nonni)).toMatchObject({ role: "young", home: nonni })

  // out of the last one, out of every device
  for (const at of [nonni, "home"]) await send("DELETE", "/api/member", { id }, elena, at)
  expect((await call("/api/me", { headers: { cookie: bruno } })).status).toBe(401)
})

test("a PIN and the devices of someone else are for an adult of every family they are in", async () => {
  const elena = await home(), bruno = await person(elena), b = await idOf(bruno)
  expect((await shown(elena)).accounts.sort()).toEqual([await idOf(elena), b].sort())
  expect((await post("/api/pin", { member: b }, elena)).status).toBe(200)

  const mare = await family(bruno, "Mare")
  expect((await shown(elena)).accounts).toEqual([await idOf(elena)])
  expect((await shown(elena)).devices.map((d) => d.member)).toEqual([await idOf(elena)])
  expect(await said(await post("/api/pin", { member: b }, elena))).toEqual([403, "other-family"])
  const { devices } = await shown(bruno)
  expect(await said(await send("DELETE", "/api/device", { id: devices.find((d) => d.member === b)!.id }, elena))).toEqual([404, "unknown"])

  // once she is an adult there too
  expect((await post("/api/join", { invite: await invite(bruno, "Elena", "adult", mare) }, elena)).status).toBe(200)
  expect((await shown(elena)).accounts.sort()).toEqual([await idOf(elena), b].sort())
  expect((await post("/api/pin", { member: b }, elena)).status).toBe(200)
  // someone who is not in this family, nobody can name here
  const anna = await person(bruno, "Anna", "adult", mare)
  expect(await said(await post("/api/pin", { member: await idOf(anna) }, elena))).toEqual([404, "unknown-person"])
})

test("whoever came in with a PIN that someone else made does not see the next family", async () => {
  const elena = await home(), bruno = await person(elena), member = await idOf(bruno)
  const enter = async (pin: string) => cookieOf(await post("/api/pin/use", { pin, device: "Android" })), pinOf = async (cookie: string, body: object = {}) => (await (await post("/api/pin", body, cookie)).json<{ pin: string }>()).pin
  const taken = await enter(await pinOf(elena, { member })), further = await enter(await pinOf(taken)), own = await enter(await pinOf(bruno)), open = await pinOf(elena, { member })
  const isIn = async (cookie: string) => (await call("/api/me", { headers: { cookie } })).status === 200
  expect(await Promise.all([taken, further, own].map(isIn))).toEqual([true, true, true])

  // with Elena in it as an adult nothing is new to her
  await family(elena, "Nonni", { people: [member] })
  expect(await Promise.all([taken, further, own, bruno].map(isIn))).toEqual([true, true, true, true])

  await family(bruno, "Mare")
  expect(await Promise.all([taken, further, own, bruno].map(isIn))).toEqual([false, false, true, true])
  expect((await post("/api/pin/use", { pin: open, device: "Android" })).status).toBe(403)
})
