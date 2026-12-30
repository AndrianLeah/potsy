import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import worker from "../../server/index.ts"
import { KEPT, LEFT_OUT, restoreSql } from "../../server/restore.ts"
import type { Exchange } from "../../shared/types.ts"
import { call } from "./call.ts"
import { meanwhile } from "./devices.ts"
import { GitHub } from "./github.ts"
import { DAY, family, home, of, person, post } from "./people.ts"

let github: GitHub, elena: string
beforeEach(async () => {
  github = new GitHub(); github.play()
  Object.assign(env, { COPY_REPO: "someone/copies", COPY_KEY: "a-key-for-the-copies" })
  elena = await home()
})
afterEach(() => { vi.restoreAllMocks(); Object.assign(env, { COPY_REPO: undefined, COPY_KEY: undefined }) })

/** The run of that moment, in UTC: Rome is two hours ahead. */
async function at(when: string): Promise<void> {
  const scheduledTime = new Date(when)
  vi.setSystemTime(scheduledTime)
  await worker.scheduled(createScheduledController({ scheduledTime, cron: "*/30 * * * *" }), env)
}
const id = () => crypto.randomUUID()
/** In folders by the first two characters: GitHub advises at most 3,000 files in one, and with all of them together that is a year. */
const where = (photo: string, size = "") => `photos/${photo.slice(0, 2)}/${photo}${size}.jpg`
const add = (table: string, set: object, row = id()) => ({ table, id: row, add: true, set })
async function tell(...changes: object[]): Promise<void> { expect((await (await post("/api/sync", { since: 0, changes }, elena)).json<Exchange>()).refused).toEqual([]) }
const rows = async () => (await (await post("/api/sync", { since: 0, changes: [] }, elena)).json<Exchange>()).rows
const last = async () => (await rows()).home[0]!.copied
const jpeg = (size: number, seed: number) => Uint8Array.from({ length: size }, (_, i) => (i < 3 ? [0xff, 0xd8, 0xff][i]! : (i * seed) % 256))
async function photo(plant: string, size = 3000, seed = 7): Promise<string> {
  const form = new FormData(), one = id()
  form.set("plant", plant); form.set("at", String(Date.now())); form.set("small", new Blob([jpeg(500, seed)])); form.set("full", new Blob([jpeg(size, seed)]))
  expect((await call(`/api/photo/${one}`, { method: "PUT", body: form, headers: { cookie: elena } })).status).toBe(200)
  return one
}
/** Someone's picture: a photo of theirs, or a drawing. */
async function face(cookie: string, seed = 5, size = 40_000): Promise<string> {
  const form = new FormData(), one = id()
  form.set("photo", new Blob([jpeg(size, seed)]))
  expect((await call(`/api/portrait/${one}`, { method: "PUT", body: form, headers: { cookie } })).status).toBe(200)
  return one
}
const draw = async (cookie: string, picture: string | null) => { expect((await call("/api/picture", { method: "PUT", body: JSON.stringify({ picture }), headers: { cookie } })).status).toBe(200) }
const FACE = (one: string) => `people/${one}.jpg`
const NAMES = ["L'erba \"buona\"", "Riga\\nuova; DROP TABLE plant; --", "🌿 薄荷 Мята"]
/** A home with everything in it. */
async function full(): Promise<{ plants: string[]; photos: string[]; place: string }> {
  const place = id(), plants = [id(), id(), id()]
  await env.DB.batch([
    env.DB.prepare("UPDATE home SET town = 'Milano', lat = 45.46, lon = 9.19, hardness = 26.5, looked = '2027-04-10', have = 'feed.green'"),
    env.DB.prepare("INSERT INTO weather (home, id, rev, et0, rain, radiation, tmin, tmax) VALUES ('home', '2026-12-31', 1, 0.5, 0, 4.25, -3, 5), ('home', '2027-04-12', 1, 3.2, 12.5, 17, 9, 19)"),
  ])
  await tell(add("place", { name: "Balcone", kind: "balcony", position: 1, faces: "S", sun: 6, rain: 1 }, place),
    ...plants.map((p, i) => add("plant", { name: NAMES[i], pot: "small", place: i ? null : place, species: i ? null : "Mentha spicata", type: "herb" }, p)),
    add("answer", { plant: plants[0], kind: "watered", at: Date.parse("2027-03-31T23:59:59Z") }), add("answer", { plant: plants[0], kind: "moist", at: Date.parse("2027-04-01T00:00:00Z") }))
  return { place, plants, photos: [await photo(plants[0]!), await photo(plants[1]!, 260_000, 11)] }
}

test("the first copy starts at once and has everything, as text anyone can read", async () => {
  const { photos } = await full()
  await at("2027-04-13T16:30:00Z")
  expect(Object.keys(github.files).sort()).toEqual(["README.md", "answers/2027-03.json", "answers/2027-04.json", "home.json", ...photos.flatMap((p) => [where(p), where(p, ".small")]), "photos.json", "weather/2026.json", "weather/2027.json"].sort())
  const kept = JSON.parse(github.text("home.json")) as Record<string, Record<string, unknown>[]>
  expect(kept.home).toMatchObject([{ town: "Milano", lat: 45.46, lon: 9.19, hardness: 26.5, tz: "Europe/Rome", looked: "2027-04-10", have: "feed.green" }])
  expect(kept.members).toMatchObject([{ name: "Elena", role: "adult" }])
  expect(kept.plants!.map((p) => p.name).sort()).toEqual([...NAMES].sort())
  // one on each line: what changed can be seen
  expect(github.text("home.json").split("\n").filter((l) => l.includes('"pot"'))).toHaveLength(3)
  expect(github.bytes(where(photos[1]!))).toEqual(jpeg(260_000, 11))
  expect(github.bytes(where(photos[1]!, ".small"))).toEqual(jpeg(500, 11))
  expect(await last()).toBe(Date.parse("2027-04-13T16:30:00Z"))
  expect(github.messages).toEqual(["What this is", "2027-04-13", "2027-04-13, photos"])
})

test("after that it runs at three at night, once, with only what changed; and with nothing new there is no commit", async () => {
  const { plants } = await full()
  await at("2027-04-13T16:30:00Z")
  const first = github.head
  for (const when of ["2027-04-13T17:00:00Z", "2027-04-13T22:30:00Z", "2027-04-14T00:30:00Z"]) { github.asked = []; await at(when); expect(github.asked).toEqual([]) }
  await at("2027-04-14T01:00:00Z")
  expect(github.head).toBe(first)
  expect(await last()).toBe(Date.parse("2027-04-14T01:00:00Z"))

  await tell(add("answer", { plant: plants[1], kind: "watered", at: Date.now() }))
  github.asked = []; github.sent = ""
  await at("2027-04-15T01:00:00Z")
  expect(github.head).not.toBe(first)
  expect(github.sent).toContain("answers/2027-04.json")
  for (const path of ["answers/2027-03.json", "weather/", "photos/"]) expect(github.sent).not.toContain(path)
  expect((JSON.parse(github.text("answers/2027-04.json")) as unknown[]).length).toBe(4)
  // the run of three did not come: the next one does it
  await at("2027-04-16T04:30:00Z")
  expect(await last()).toBe(Date.parse("2027-04-16T04:30:00Z"))
})

test("many photos go a few at a time, and it says it is done only at the end", async () => {
  const { plants } = await full(), all: string[] = []
  for (let i = 0; i < 9; i++) all.push(await photo(plants[0]!, 3000, 13 + i))
  await at("2027-04-13T16:30:00Z")
  expect(await last()).toBeNull()
  // what is written is there from the first moment
  expect(github.text("home.json")).toContain("Elena")
  for (const when of ["17:00", "17:30"]) { await at(`2027-04-13T${when}:00Z`); expect(await last()).toBeNull() }
  await at("2027-04-13T18:00:00Z")
  expect(await last()).toBe(Date.parse("2027-04-13T18:00:00Z"))
  for (const p of all) expect(github.files[where(p)]).toBeDefined()
  expect((JSON.parse(github.text("photos.json")) as unknown[]).length).toBe(11)
})

test("whatever goes wrong at GitHub, nothing is lost and the next run goes on", async () => {
  await full()
  const troubles = ["GET", "GET git/ref", "GET git/commits", "GET git/trees", "POST git/blobs", "POST git/trees", "POST git/commits", "PATCH"]
  await github.commit("before", {})
  let minute = Date.parse("2027-04-13T16:30:00Z")
  for (const line of troubles) for (const status of [401, 500]) {
    github.trouble = { [line]: status }
    await at(new Date((minute += 1_800_000)).toISOString())
    expect([line, status, await last()]).toEqual([line, status, null])
  }
  github.trouble = { PATCH: () => { throw new Error("cut off") } }
  await at(new Date((minute += 1_800_000)).toISOString())
  expect(await last()).toBeNull()
  github.trouble = {}
  await at(new Date((minute += 1_800_000)).toISOString())
  expect(await last()).toBe(minute)
  expect(github.files["home.json"]).toBeDefined()
})

test("someone else wrote to the repository meanwhile: theirs stays, and ours goes on top the next time", async () => {
  await full()
  await github.commit("before", {})
  github.trouble = { "POST git/commits": async () => { github.trouble = {}; await github.commit("a note", { "note.txt": await github.blob(btoa("hello")) }) } }
  await at("2027-04-13T16:30:00Z")
  expect(github.messages).toEqual(["before", "a note"])
  await at("2027-04-13T17:00:00Z")
  expect(github.text("note.txt")).toBe("hello")
  expect(github.messages.slice(0, 3)).toEqual(["before", "a note", "2027-04-13"])
})

test("cut off after the commit and before writing it down, the next run finds everything there", async () => {
  await full()
  await at("2027-04-13T16:30:00Z")
  const { head } = github
  await env.DB.batch(["UPDATE home SET copied = NULL", "UPDATE counter SET copied_rev = 0, copied_head = NULL"].map((s) => env.DB.prepare(s)))
  await env.PHOTOS.prepare("UPDATE photo SET copied = 0").run()
  await at("2027-04-13T17:00:00Z")
  expect(github.head).toBe(head)
  expect(await last()).toBe(Date.parse("2027-04-13T17:00:00Z"))
})

test("a new repository in place of the old one gets everything again", async () => {
  const { photos } = await full()
  await at("2027-04-13T16:30:00Z")
  for (const start of ["empty", "with its first file"]) {
    github = new GitHub(); vi.restoreAllMocks(); github.play(); github.branch = "master"
    if (start !== "empty") await github.commit("first", { "README.md": await github.blob(btoa("mine")) })
    await at(start === "empty" ? "2027-04-14T01:00:00Z" : "2027-04-15T01:00:00Z")
    await at(start === "empty" ? "2027-04-14T01:30:00Z" : "2027-04-15T01:30:00Z")
    expect([start, Object.keys(github.files).filter((f) => /^(answers|weather|photos)\//.test(f)).length]).toEqual([start, 8])
    expect(github.files[where(photos[0]!)]).toBeDefined()
    if (start !== "empty") expect(github.text("README.md")).toBe("mine")
  }
})

test("a repository everyone can read gets nothing", async () => {
  await full()
  github.private = false
  await at("2027-04-13T16:30:00Z")
  expect(github.asked).toEqual(["GET"])
  expect(github.sent).toBe("")
  expect(await last()).toBeNull()
})

test("without a repository and its key nothing is asked", async () => {
  await full()
  for (const missing of ["COPY_REPO", "COPY_KEY"]) {
    Object.assign(env, { COPY_REPO: "someone/copies", COPY_KEY: "a-key", [missing]: undefined })
    await at("2027-04-13T16:30:00Z")
  }
  expect(github.asked).toEqual([])
})

test("nothing that lets anyone in is in the copy", async () => {
  await full()
  await person(elena); await post("/api/invite", { name: "Marta", role: "young" }, elena); await post("/api/pin", {}, elena)
  await at("2027-04-13T16:30:00Z")
  const all = Object.keys(github.files).filter((f) => f.endsWith(".json")).map((f) => github.text(f)).join("\n")
  for (const table of ["session", "invite", "pin"]) {
    const { results } = await env.DB.prepare(`SELECT hash FROM ${table}`).all<{ hash: string }>()
    expect(results.length).toBeGreaterThan(0)
    for (const { hash } of results) expect(all).not.toContain(hash)
  }
  expect(all).not.toContain("Marta")
  expect(all).toContain("Bruno")
})

test("every column of the home is in the copy, or left out on purpose", async () => {
  for (const [table, columns] of Object.entries(KEPT)) {
    const { results } = await (table === "photo" ? env.PHOTOS : env.DB).prepare(`SELECT name FROM pragma_table_info('${table}')`).all<{ name: string }>()
    expect([table, ...results.map((r) => r.name).filter((n) => !(LEFT_OUT[table] ?? []).includes(n)).sort()]).toEqual([table, ...[...columns].sort()])
  }
  const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT LIKE 'd1_%'").all<{ name: string }>()
  expect(results.map((r) => r.name).filter((n) => !(n in KEPT)).sort()).toEqual(["attempt", "challenge", "counter", "invite", "owed", "passkey", "pin", "push", "session", "told", "warning"])
})

const TABLES = [["DB", "home"], ["DB", "person"], ["DB", "portrait"], ["DB", "member"], ["DB", "place"], ["DB", "plant"], ["DB", "answer"], ["DB", "weather"], ["PHOTOS", "photo"]] as const
const everything = async () => Object.fromEntries(await Promise.all(TABLES.map(async ([db, t]) => [t, (await env[db].prepare(`SELECT ${KEPT[t].join(", ")}${t === "photo" ? ", hex(small) AS small, hex(full) AS full" : t === "portrait" ? ", hex(bytes) AS bytes" : ""} FROM ${t} ORDER BY id`).all()).results] as const)))
/** Into an empty home, as the command does. */
async function restore(files: Record<string, string>, bytes: (path: string) => Uint8Array | undefined): Promise<void> {
  for (const t of ["session", "invite", "pin", "passkey", "push", "member", "person", "home", "place", "plant", "answer", "weather"]) await env.DB.prepare(`DELETE FROM ${t}`).run()
  await env.DB.prepare("UPDATE counter SET copied_rev = 0, copied_head = NULL").run()
  await env.PHOTOS.prepare("DELETE FROM photo").run()
  for (const { db, sql } of restoreSql(files, bytes)) {
    expect(sql.length).toBeLessThan(100_000)
    expect(sql).not.toContain("\n")
    await env[db].prepare(sql).run()
  }
}

test("from the repository into an empty home: every row and every byte is the same", async () => {
  const { plants } = await full()
  await face(elena); await face(await person(elena), 9); await draw(await person(elena, "Carla"), "frog")
  // more than fits in one statement
  for (let i = 0; i < 6; i++) await tell(...Array.from({ length: 200 }, (_, n) => add("answer", { plant: plants[n % 3], kind: "watered", at: Date.now() - (i * 200 + n) * DAY / 9 })))
  for (const when of ["16:30", "17:00", "17:30"]) if ((await last()) === null) await at(`2027-04-13T${when}:00Z`)
  expect(await last()).not.toBeNull()
  const before = await everything()
  await restore(Object.fromEntries(Object.keys(github.files).filter((f) => !f.endsWith(".jpg")).map((f) => [f, github.text(f)])), (path) => (github.files[path] ? github.bytes(path) : undefined))
  expect(await everything()).toEqual(before)

  // who comes in takes the whole home, and the copy goes on from here
  await env.DB.prepare("INSERT INTO session (hash, person, device, created, seen, expires) SELECT '0', id, 'x', 0, 0, 0 FROM member LIMIT 0").run()
  expect(await env.DB.prepare("SELECT h.copied, c.copied_rev, c.copied_head, h.rev FROM home h, counter c").first()).toEqual({ copied: null, copied_rev: 0, copied_head: null, rev: 1 })
  const { head } = github
  for (const when of ["01:00", "01:30", "02:00"]) await at(`2027-04-14T${when}:00Z`)
  expect(github.head).toBe(head)
})

test("an adult takes everything along in one go, a young person does not", async () => {
  const { photos } = await full(), mine = await face(elena), before = await everything(), get = (cookie: string) => call("/api/copy", { headers: { cookie } })
  expect((await get(await person(elena, "Paolo", "young"))).status).toBe(403)
  expect((await get("")).status).toBe(401)
  await env.DB.prepare("DELETE FROM session WHERE person IN (SELECT id FROM person WHERE name = 'Paolo')").run()
  await env.DB.batch(["DELETE FROM invite", "DELETE FROM member WHERE name = 'Paolo'", "DELETE FROM person WHERE name = 'Paolo'"].map((s) => env.DB.prepare(s)))
  const all = (await (await get(elena)).json()) as { files: Record<string, string>; parts: string[]; photos: string[]; people: string[] }
  // the answers come month by month: years of them at once would be too much for the server
  expect(all.parts).toEqual(["answers/2027-03.json", "answers/2027-04.json", "weather/2026.json", "weather/2027.json"])
  const part = (name: string, cookie = elena) => call(`/api/copy/${/([\d-]+)\.json$/.exec(name)![1]!}`, { headers: { cookie } })
  for (const p of all.parts) all.files[p] = await (await part(p)).text()
  expect((await part("answers/2020-01.json")).status).toBe(404)
  expect((await call("/api/copy/x'y", { headers: { cookie: elena } })).status).toBe(404)
  expect([...all.photos].sort()).toEqual([...photos].sort())
  const bytes = new Map<string, Uint8Array>()
  for (const p of all.photos) for (const [query, name] of [["", ".jpg"], ["?small", ".small.jpg"]] as const) bytes.set(`photos/${p}${name}`, new Uint8Array(await (await call(`/api/photo/${p}${query}`, { headers: { cookie: elena } })).arrayBuffer()))
  expect(all.people).toEqual([mine])
  for (const p of all.people) bytes.set(FACE(p), new Uint8Array(await (await call(`/api/portrait/${p}`, { headers: { cookie: elena } })).arrayBuffer()))
  await restore(all.files, (path) => bytes.get(path))
  expect(await everything()).toEqual(before)
})

test("a young person gets no part of it either", async () => {
  await full()
  const cookie = await person(elena, "Paolo", "young")
  expect((await call("/api/copy/2027-04", { headers: { cookie } })).status).toBe(403)
})

test("a file that is not one of the copy stops the restore before anything is written", () => {
  const good = { "home.json": '{"home":[{"id":"home","tz":"Europe/Rome"}],"members":[{"id":"a","name":"Elena","role":"adult"}],"places":[],"plants":[]}' }
  expect([...restoreSql(good, () => undefined)].length).toBeGreaterThan(0)
  expect(() => [...restoreSql({}, () => undefined)]).toThrow("home.json")
  expect(() => [...restoreSql({ "home.json": "{" }, () => undefined)]).toThrow("home.json")
  expect(() => [...restoreSql({ ...good, "answers/2027-04.json": "{}" }, () => undefined)]).toThrow("answers/2027-04.json")
})

test("the phones hear how full the space for the photos is", async () => {
  await full()
  Object.assign(env, { COPY_KEY: undefined })
  await env.DB.prepare("UPDATE home SET photos = 40").run()
  await at("2027-04-13T16:30:00Z")
  expect((await rows()).home[0]!.photos).toBe(0)
  const { rev } = (await rows()).home[0]!
  await at("2027-04-13T17:00:00Z")
  // the same again is not news
  expect((await rows()).home[0]!.rev).toBe(rev)
})

const bin = (...plants: string[]) => call("/api/bin", { method: "DELETE", body: JSON.stringify({ plants }), headers: { "content-type": "application/json", cookie: elena } })
const written = () => Object.keys(github.files).filter((f) => f.endsWith(".json")).map((f) => github.text(f)).join("\n")

test("a plant in the bin is in the copy; gone for good, it is gone from there too, and from the older versions", async () => {
  const { plants, photos } = await full()
  await at("2027-04-13T16:30:00Z")
  await github.commit("mine", { ...github.files, "note.txt": await github.blob(btoa("hello")) })
  await tell({ table: "plant", id: plants[0], set: { removed: 1 } })
  await at("2027-04-14T01:00:00Z")
  expect(written()).toContain(plants[0]!)
  expect(github.messages.length).toBeGreaterThan(3)

  expect((await bin(plants[0]!)).status).toBe(200)
  await at("2027-04-15T01:00:00Z")
  expect(written()).not.toContain(plants[0]!)
  // all its answers: the month that had only those is gone, as its photo is
  expect(Object.keys(github.files).sort()).toEqual(["README.md", "answers/2027-04.json", "home.json", "note.txt", where(photos[1]!), where(photos[1]!, ".small"), "photos.json", "weather/2026.json", "weather/2027.json"].sort())
  expect(github.messages).toEqual(["2027-04-15"])
  expect(await last()).toBe(Date.parse("2027-04-15T01:00:00Z"))

  // from here on as every other night
  await tell(add("answer", { plant: plants[1], kind: "watered", at: Date.now() }))
  await at("2027-04-16T01:00:00Z")
  expect(github.messages).toEqual(["2027-04-15", "2027-04-16"])
  const { head } = github
  await at("2027-04-17T01:00:00Z")
  expect(github.head).toBe(head)
})

test("a photo taken away is gone from the copy too, and from the older versions; the plant and its other photos stay", async () => {
  const { plants, photos } = await full(), more = await photo(plants[0]!, 700, 3)
  await at("2027-04-13T16:30:00Z"); await at("2027-04-13T17:00:00Z")
  expect(Object.keys(github.files)).toContain(where(more))
  const gone = (id: string) => ({ table: "answer", id, set: { undone: 1 } })
  await tell(gone(photos[0]!))
  await at("2027-04-14T01:00:00Z")
  expect(Object.keys(github.files).filter((f) => f.endsWith(".jpg")).sort()).toEqual([photos[1]!, more].flatMap((p) => [where(p), where(p, ".small")]).sort())
  expect(github.text("photos.json")).not.toContain(photos[0]!); expect(github.text("home.json")).toContain(plants[0]!)
  expect(github.messages).toHaveLength(1)
  // taken away just as a copy starts, or while it is being written
  for (const [moment, id, day] of [["GET", photos[1]!, 15], ["POST git/commits", more, 17]] as const) {
    if (day === 17) await tell(add("answer", { plant: plants[1], kind: "watered", at: Date.now() }))
    github.trouble = { [moment]: async () => { github.trouble = {}; await tell(gone(id)) } }
    await at(`2027-04-${day}T01:00:00Z`); await at(`2027-04-${day + 1}T01:00:00Z`)
    expect([moment, Object.keys(github.files).some((f) => f.includes(id)), github.text("photos.json").includes(id)]).toEqual([moment, false, false])
    expect(github.messages).toHaveLength(1)
  }
  // and nothing more to do from here on
  const { head } = github; await at("2027-04-19T01:00:00Z"); expect(github.head).toBe(head)
})

test("a photo taken back before it was ever copied costs nothing: the copy goes on as every night", async () => {
  const { plants, photos } = await full()
  await at("2027-04-13T16:30:00Z"); await at("2027-04-13T17:00:00Z")
  const before = github.messages.length, blurred = await photo(plants[0]!, 700, 3)
  await tell({ table: "answer", id: blurred, set: { undone: 1 } })
  await at("2027-04-14T01:00:00Z")
  expect(Object.keys(github.files).filter((f) => f.endsWith(".jpg"))).toHaveLength(photos.length * 2)
  // the older versions are still there, with one more on top
  expect(github.messages).toHaveLength(before + 1)
})

test("a photo that was already there when the server stopped halfway is taken out like the others", async () => {
  const { plants } = await full()
  await at("2027-04-13T16:30:00Z"); await at("2027-04-13T17:00:00Z")
  const late = await photo(plants[0]!, 700, 3), { head } = github
  await at("2027-04-14T01:00:00Z")
  expect(Object.keys(github.files).some((f) => f.includes(late))).toBe(true)
  // it was written there, and nothing was noted of it any more
  await env.DB.batch([env.DB.prepare("UPDATE counter SET copied_head = ?").bind(head), env.DB.prepare("UPDATE home SET copied = ?").bind(Date.parse("2027-04-13T17:00:00Z"))])
  await env.PHOTOS.prepare("UPDATE photo SET copied = 2 WHERE id = ?").bind(late).run()
  await tell({ table: "answer", id: late, set: { undone: 1 } })
  await at("2027-04-14T01:30:00Z"); await at("2027-04-14T02:00:00Z")
  expect(Object.keys(github.files).some((f) => f.includes(late))).toBe(false)
  expect(github.messages).toHaveLength(1)
})

test("starting over never writes over what someone just put there, and tries again", async () => {
  const { plants } = await full()
  await at("2027-04-13T16:30:00Z")
  await tell({ table: "plant", id: plants[0], set: { removed: 1 } }); await bin(plants[0]!)
  github.trouble = { "POST git/commits": async () => { github.trouble = {}; await github.commit("a note", { ...github.files, "note.txt": await github.blob(btoa("hello")) }) } }
  await at("2027-04-14T01:00:00Z")
  expect(github.messages.at(-1)).toBe("a note")
  await at("2027-04-14T01:30:00Z")
  expect(github.text("note.txt")).toBe("hello")
  expect(github.messages).toEqual(["2027-04-14"])
  expect(written()).not.toContain(plants[0]!)
})

test("emptied while a copy is being written, the next one takes it out", async () => {
  const { plants } = await full()
  await at("2027-04-13T16:30:00Z")
  await tell({ table: "plant", id: plants[0], set: { removed: 1 } })
  github.trouble = { "POST git/commits": async () => { github.trouble = {}; expect((await bin(plants[0]!)).status).toBe(200) } }
  await at("2027-04-14T01:00:00Z")
  await at("2027-04-15T01:00:00Z")
  expect(written()).not.toContain(plants[0]!)
  expect(github.messages).toEqual(["2027-04-15"])
})

test("emptied just as a copy starts, it is gone from there and from the older versions all the same", async () => {
  const { plants } = await full()
  await at("2027-04-13T16:30:00Z")
  for (const [moment, plant, day] of [["GET", plants[0]!, 14], ["GET git/commits", plants[1]!, 16]] as const) {
    await tell({ table: "plant", id: plant, set: { removed: 1 } })
    github.trouble = { [moment]: async () => { github.trouble = {}; expect((await bin(plant)).status).toBe(200) } }
    await at(`2027-04-${day}T01:00:00Z`)
    await at(`2027-04-${day + 1}T01:00:00Z`)
    expect([moment, written().includes(plant)]).toEqual([moment, false])
    expect(github.messages).toHaveLength(1)
  }
  expect(Object.keys(github.files).filter((f) => f.endsWith(".jpg"))).toEqual([])
})

test("years of answers go a few months at a time, and it says it is done only at the end", async () => {
  const { plants } = await full()
  // two plants in each month: with one of them gone, every file is written again
  await tell(...Array.from({ length: 60 }, (_, i) => add("answer", { plant: plants[1 + (i % 2)], kind: "watered", at: Date.parse("2024-06-15T10:00:00Z") + (i >> 1) * 30 * DAY })))
  const months = async () => (await env.DB.prepare("SELECT count(DISTINCT strftime('%Y-%m', at / 1000, 'unixepoch')) AS n FROM answer").first<{ n: number }>())!.n
  let minute = Date.parse("2027-04-13T16:30:00Z"), runs = 0
  const all = async () => { runs = 0; do { github.sent = ""; const before = await last(); await at(new Date((minute += 1_800_000)).toISOString()); runs++; expect((github.sent.match(/"path":"answers/g) ?? []).length).toBeLessThanOrEqual(5); if ((await last()) !== before) break } while (runs < 20) }
  await all()
  expect(runs).toBeGreaterThan(5)
  expect(Object.keys(github.files).filter((f) => f.startsWith("answers/"))).toHaveLength(await months())

  // taken out of all those months, and the history starts again only when it is out of the last one
  await tell({ table: "plant", id: plants[2], set: { removed: 1 } }); await bin(plants[2]!)
  minute = Date.parse("2027-04-14T01:00:00Z") - 1_800_000
  await all()
  expect(runs).toBeGreaterThan(5)
  expect(written()).not.toContain(plants[2]!)
  expect(github.messages).toHaveLength(1)
})

const localDay = (at: number | null) => new Date(at!).getUTCDate()
test("back to an earlier repository, or one put back to an older version: what is missing there goes too", async () => {
  const { plants } = await full(), first = github
  await at("2027-04-13T16:30:00Z")
  const old = first.head
  await tell(add("answer", { plant: plants[0], kind: "watered", at: Date.parse("2027-02-10T10:00:00Z") })); const one = await photo(plants[0]!)
  github = new GitHub(); vi.restoreAllMocks(); github.play()
  await at("2027-04-14T01:00:00Z")
  expect(github.files["answers/2027-02.json"]).toBeDefined()

  github = first; vi.restoreAllMocks(); github.play()
  for (const [day, head] of [[15, first.head], [16, old]] as const) {
    github.head = head
    for (const time of ["01:00", "01:30"]) await at(`2027-04-${day}T${time}:00Z`)
    expect([day, github.files["answers/2027-02.json"] !== undefined, github.files[where(one)] !== undefined, github.text("photos.json").includes(one)]).toEqual([day, true, true, true])
    expect(localDay(await last())).toBe(day)
  }
})

/** One more family with a plant, a photo, an answer and weather of its own; Bruno is only in this one. */
async function another(): Promise<{ nonni: string; plant: string; photo: string }> {
  const nonni = await family(elena, "Nonni", { first: "Casa nostra" }), plant = id(), one = id(), form = new FormData()
  await person(elena, "Bruno", "young", nonni)
  await post("/api/changes", { changes: [add("plant", { name: "Aloe", pot: "small" }, plant), add("answer", { plant, kind: "watered", at: Date.parse("2027-04-02T00:00:00Z") })] }, elena, of(nonni))
  form.set("plant", plant); form.set("at", String(Date.now())); form.set("small", new Blob([jpeg(500, 3)])); form.set("full", new Blob([jpeg(3000, 3)]))
  expect((await call(`/api/photo/${one}`, { method: "PUT", body: form, headers: { cookie: elena, ...of(nonni) } })).status).toBe(200)
  await env.DB.prepare("INSERT INTO weather (home, id, rev, et0, rain, radiation, tmin, tmax) VALUES (?, '2027-04-12', 1, 1, 2, 3, 4, 5)").bind(nonni).run()
  await env.DB.prepare("DELETE FROM invite").run()
  return { nonni, plant, photo: one }
}
const inOrder = async () => Object.fromEntries(Object.entries(await everything()).map(([t, r]) => [t, r.map((x) => JSON.stringify(x)).sort()]))

test("the copy of the night has every family, and all of them come back", async () => {
  await full(); const { nonni } = await another(), before = await inOrder()
  await at("2027-04-13T16:30:00Z"); await at("2027-04-13T17:00:00Z")
  const kept = JSON.parse(github.text("home.json")) as Record<string, { id: string; home?: string; name: string }[]>
  expect(kept.home!.map((h) => h.name).sort()).toEqual(["Casa nostra", "Nonni"])
  expect(kept.members!.filter((m) => m.home === nonni).map((m) => m.name).sort()).toEqual(["Bruno", "Elena"])
  await restore(Object.fromEntries(Object.keys(github.files).filter((f) => f.endsWith(".json")).map((f) => [f, github.text(f)])), (path) => (github.files[path] ? github.bytes(path) : undefined))
  expect(await inOrder()).toEqual(before)
})

test("one takes along only the family that is open", async () => {
  const first = await full(), { nonni, plant, photo: one } = await another()
  const take = async (at?: string) => {
    const get = (path: string) => call(`/api/copy${path}`, { headers: { cookie: elena, ...of(at) } }), all = await (await get("")).json<{ files: Record<string, string>; parts: string[]; photos: string[] }>()
    return { ...all, house: JSON.parse(all.files["home.json"]!) as Record<string, { id: string; name: string }[]>, april: await (await get("/2027-04")).text(), weather: await (await get("/2027")).text() }
  }
  const theirs = await take(nonni), ours = await take()
  expect(theirs.house).toMatchObject({ home: [{ id: nonni, name: "Nonni" }], places: [], plants: [{ id: plant }] })
  expect(theirs.house.people!.map((p) => p.name).sort()).toEqual(["Bruno", "Elena"])
  expect([theirs.photos, theirs.parts]).toEqual([[one], ["answers/2027-04.json", "weather/2027.json"]])
  for (const text of [theirs.april, theirs.weather, theirs.files["photos.json"]!]) expect((JSON.parse(text) as { home: string }[]).map((r) => r.home)).toEqual(expect.not.arrayContaining(["home"]))
  expect(ours.house.people!.map((p) => p.name)).toEqual(["Elena"])
  expect([...ours.photos].sort()).toEqual([...first.photos].sort())
  expect(ours.april + ours.weather + JSON.stringify(ours.files)).not.toContain(nonni)
})

test("photos of before they had folders stay where they are in the repository, and are not sent again", async () => {
  const { photos } = await full()
  await at("2027-04-13T16:30:00Z")
  const flat = Object.fromEntries(Object.entries(github.files).map(([path, what]) => [path.replace(/^photos\/..\//, "photos/"), what]))
  await github.commit("as it was", flat); github.asked = []
  await at("2027-04-14T01:00:00Z")
  expect(github.asked.filter((a) => a.includes("git/blobs"))).toEqual([])
  expect(Object.keys(github.files)).toEqual(expect.arrayContaining(photos.flatMap((p) => [`photos/${p}.jpg`, `photos/${p}.small.jpg`])))
  expect(await last()).toBe(Date.parse("2027-04-14T01:00:00Z"))
})

test("a family that is gone for good is gone from there too, and from the older versions", async () => {
  const theirs = await another()
  await full()
  for (const when of ["2027-04-14T01:30Z", "2027-04-14T02:00Z", "2027-04-14T02:30Z"]) await at(when)
  expect(written()).toContain(theirs.plant); expect(Object.keys(github.files)).toContain(where(theirs.photo))
  expect((await call("/api/family", { method: "DELETE", headers: { cookie: elena, ...of(theirs.nonni) } })).status).toBe(200)
  // in the bin it is still there
  await at("2027-04-15T01:30Z")
  expect(written()).toContain(theirs.plant)
  await at("2027-04-23T01:30Z"); await at("2027-04-23T02:00Z")
  for (const gone of [theirs.nonni, theirs.plant, theirs.photo]) expect(written()).not.toContain(gone)
  expect(Object.keys(github.files).filter((f) => f.includes(theirs.photo))).toEqual([])
  expect(github.messages).toHaveLength(1)
  expect(await env.DB.prepare("SELECT count(*) AS n FROM owed").first()).toEqual({ n: 0 })
})

test("with the last family the copy empties itself, and then nothing more is asked", async () => {
  const { plants, photos } = await full()
  await at("2027-04-14T01:30Z"); await at("2027-04-14T02:00Z")
  expect(written()).toContain(plants[0])
  expect((await call("/api/family", { method: "DELETE", headers: { cookie: elena } })).status).toBe(200)
  await at("2027-04-23T01:30Z"); await at("2027-04-23T02:00Z"); await at("2027-04-23T02:30Z")
  for (const gone of [...plants, ...photos, "Elena"]) expect(written()).not.toContain(gone)
  expect(Object.keys(github.files).filter((f) => f.startsWith("photos/"))).toEqual([])
  expect(github.messages).toHaveLength(1)
  github.asked = []; await at("2027-04-24T01:30Z")
  expect(github.asked).toEqual([])
})

test("a picture that was changed is gone from the copy too, and from the older versions", async () => {
  const { photos } = await full(), one = await face(elena), theirs = await face(await person(elena), 9), nights = async (...days: number[]) => { for (const d of days) for (const time of ["01:00", "01:30"]) await at(`2027-04-${d}T${time}:00Z`) }
  await nights(14)
  expect(github.bytes(FACE(one))).toEqual(jpeg(40_000, 5)); expect(Object.keys(github.files)).toEqual(expect.arrayContaining([FACE(theirs), where(photos[0]!)]))
  const two = await face(elena, 11)
  await nights(15)
  expect(Object.keys(github.files).filter((f) => f.startsWith("people/")).sort()).toEqual([FACE(two), FACE(theirs)].sort())
  expect(github.text("home.json")).not.toContain(one)
  expect(github.messages).toHaveLength(1)
  await draw(elena, "bee")
  await nights(16)
  expect([Object.keys(github.files).filter((f) => f.startsWith("people/")), github.messages.length]).toEqual([[FACE(theirs)], 1])
  expect(JSON.parse(github.text("home.json"))).toMatchObject({ people: expect.arrayContaining([expect.objectContaining({ name: "Elena", picture: "bee" })]) as unknown })
  // and nothing more to do from here on
  const { head } = github; await nights(17); expect(github.head).toBe(head)
})

test("one changed before it was ever copied costs nothing", async () => {
  await full(); await at("2027-04-13T16:30:00Z"); await at("2027-04-13T17:00:00Z")
  const before = github.messages.length
  await face(elena); await draw(elena, "corn")
  await at("2027-04-14T01:00:00Z")
  expect(github.messages).toHaveLength(before + 1)
})

test("one changed while it is being copied is not left there", async () => {
  await full(); const one = await face(elena)
  github.trouble = { "POST git/blobs": async () => { github.trouble = {}; await draw(elena, "corn") } }
  for (const when of ["13T16:30", "13T17:00", "14T01:00", "14T01:30", "15T01:00"]) await at(`2027-04-${when}:00Z`)
  expect(Object.keys(github.files)).not.toContain(FACE(one))
  expect(await env.DB.prepare("SELECT count(*) AS n FROM owed").first()).toEqual({ n: 0 })
})

test("many people at once: a few pictures in each run, and it says it is done only at the end", async () => {
  await full()
  const all = [await face(elena)]
  for (const name of ["Bruno", "Carla", "Dario", "Ada"]) all.push(await face(await person(elena, name), 9, 3000))
  await at("2027-04-13T16:30:00Z")
  expect(await last()).toBeNull()
  for (const when of ["17:00", "17:30", "18:00"]) await at(`2027-04-13T${when}:00Z`)
  expect(await last()).not.toBeNull()
  expect(Object.keys(github.files).filter((f) => f.startsWith("people/")).sort()).toEqual(all.map(FACE).sort())
})

test("a picture without its file comes back as the letter, and a home of before there were pictures as it was", async () => {
  await full(); const one = await face(elena); await draw(await person(elena), "frog")
  for (const when of ["16:30", "17:00"]) await at(`2027-04-13T${when}:00Z`)
  const files = Object.fromEntries(Object.keys(github.files).filter((f) => f.endsWith(".json")).map((f) => [f, github.text(f)])), pictures = async () => (await env.DB.prepare("SELECT name, picture FROM person ORDER BY name").all()).results
  await restore(files, (path) => (github.files[path] && path !== FACE(one) ? github.bytes(path) : undefined))
  expect(await pictures()).toEqual([{ name: "Bruno", picture: "frog" }, { name: "Elena", picture: null }])
  expect((await env.DB.prepare("SELECT id FROM portrait").all()).results).toEqual([])
  const old = JSON.parse(files["home.json"]!) as { people: Record<string, unknown>[] }
  for (const p of old.people) delete p.picture
  await restore({ ...files, "home.json": JSON.stringify(old) }, () => undefined)
  expect(await pictures()).toEqual([{ name: "Bruno", picture: null }, { name: "Elena", picture: null }])
})

test("one takes along only the pictures of who is in that family now", async () => {
  const mine = await face(elena), bruno = await person(elena), his = await face(bruno, 9), take = async (at?: string) => (await call("/api/copy", { headers: { cookie: elena, ...of(at) } })).json<{ files: Record<string, string>; people: string[] }>()
  const nonni = await family(elena), zii = await family(bruno, "Zii")
  expect([(await take()).people.sort(), (await take(nonni)).people]).toEqual([[mine, his].sort(), [mine]])
  await call("/api/member", { method: "DELETE", body: JSON.stringify({ id: (await env.DB.prepare("SELECT id FROM person WHERE name = 'Bruno'").first<{ id: string }>())!.id }), headers: { cookie: elena } })
  const after = await take()
  // his name stays beside what he did, his picture is for the family he is in
  expect([after.people, after.files["home.json"]!.includes(his), after.files["home.json"]!.includes("Bruno")]).toEqual([[mine], false, true])
  expect((await call(`/api/portrait/${his}`, { headers: { cookie: bruno, ...of(zii) } })).status).toBe(200)
})

test("one changed in the instant after the copy has read it is not left there either", async () => {
  await full(); const one = await face(elena), did = meanwhile(/UPDATE portrait SET copied = 2/, () => draw(elena, "corn"))
  for (const when of ["13T16:30", "13T17:00", "14T01:00", "14T01:30", "15T01:00"]) await at(`2027-04-${when}:00Z`)
  expect([did(), Object.keys(github.files).includes(FACE(one))]).toEqual([true, false])
  expect(await env.DB.prepare("SELECT count(*) AS n FROM owed").first()).toEqual({ n: 0 })
})

test("a photo taken away between the copy's look and its note is not left there", async () => {
  const { photos: [photo], plants } = await full()
  // someone empties a bin that has nothing left in it: what was taken away goes all the same
  const did = meanwhile(/UPDATE photo SET copied = 2/, async () => { await tell({ table: "answer", id: photo, set: { undone: 1 } }); expect((await bin(plants[2]!)).status).toBe(200) })
  for (const when of ["13T16:30", "13T17:00", "13T17:30", "14T01:00", "14T01:30", "15T01:00"]) await at(`2027-04-${when}:00Z`)
  expect([did(), Object.keys(github.files).filter((f) => f.includes(photo!))]).toEqual([true, []])
  expect(await env.DB.prepare("SELECT count(*) AS n FROM owed").first()).toEqual({ n: 0 })
})
