import { globSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { afterEach, beforeEach, expect, test } from "vitest"
import { restore, type Run } from "../../scripts/restore.ts"

let folder: string, db: Record<"DB" | "PHOTOS", DatabaseSync>, said: string[], did: string[]
const P = "11111111-1111-4111-8111-111111111111", M = "22222222-2222-4222-8222-222222222222"
const put = (path: string, what: string | Uint8Array) => { mkdirSync(dirname(join(folder, path)), { recursive: true }); writeFileSync(join(folder, path), what) }
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "potsy-copy-")); said = []; did = []
  db = { DB: new DatabaseSync(":memory:"), PHOTOS: new DatabaseSync(":memory:") }
  for (const [name, path] of [["DB", "migrations"], ["PHOTOS", "migrations-photos"]] as const) for (const f of globSync(`${path}/*.sql`).sort()) db[name].exec(readFileSync(f, "utf8"))
  put("home.json", JSON.stringify({ home: [{ id: "home", tz: "Europe/Rome", town: "Milano" }], members: [{ id: M, name: "Paolo", role: "young", lang: "it", remind: 1, remind_at: "18:30", cold: 1, removed: 0 }, { id: P, name: "Elena", role: "adult", lang: "it", remind: 1, remind_at: "18:30", cold: 1, removed: 0 }], places: [], plants: [{ id: P, name: "Basilico'; --", pot: "small", photo: P, removed: 0 }] }))
  put("photos.json", JSON.stringify([{ id: P, plant: P, at: 5, member: M }, { id: M, plant: P, at: 6, member: M }]))
  put(`photos/${P}.jpg`, new Uint8Array(100_000).fill(200)); put(`photos/${P}.small.jpg`, new Uint8Array(10).fill(3))
})
afterEach(() => { rmSync(folder, { recursive: true, force: true }) })
const run: Run = (name, what) => { did.push(`${name} ${"ask" in what ? "ask" : "file"}`); if ("file" in what) { db[name].exec(readFileSync(what.file, "utf8")); return [] } return db[name].prepare(what.ask).all() as { people: number }[] }

test("a folder goes into an empty home, and it says how to come in", () => {
  // folders made by others come with files of their own
  put("README.md", "# hello"); put("answers/2027-04.json", JSON.stringify([{ id: P, plant: P, member: M, kind: "watered", at: 5, undone: 0 }]))
  restore(folder, run, (text) => said.push(text))
  expect(did).toEqual(["DB ask", "PHOTOS file", "DB file"])
  expect(db.DB.prepare("SELECT name FROM plant").all()).toEqual([{ name: "Basilico'; --" }])
  expect(db.DB.prepare("SELECT kind, at FROM answer").all()).toEqual([{ kind: "watered", at: 5 }])
  // the photo whose file is not there is left out
  expect(db.PHOTOS.prepare("SELECT id, length(full) AS size, hex(small) AS small, copied FROM photo").all()).toEqual([{ id: P, size: 100_000, small: "03".repeat(10), copied: 2 }])
  // of a copy of before there were several
  expect(said.at(-1)).toMatch(/npm run pin -- Elena\n\nThe others then get theirs in the app/)
})

test("one folder deeper, as GitHub's own download and Windows leave it, it is found too", () => {
  const outer = mkdtempSync(join(tmpdir(), "potsy-outer-"))
  renameSync(folder, join(outer, "copies-main")); folder = outer
  restore(folder, run, () => {})
  expect(db.DB.prepare("SELECT count(*) AS n FROM plant").all()).toEqual([{ n: 1 }])
  expect(db.PHOTOS.prepare("SELECT count(*) AS n FROM photo").all()).toEqual([{ n: 1 }])
})

test("cut off halfway, it can be run again: until all the photos are there the home stays empty", () => {
  for (const stop of ["PHOTOS", "DB"]) {
    expect(() => { restore(folder, (name, what) => { if ("file" in what && name === stop) { if (stop === "PHOTOS") db.PHOTOS.exec(readFileSync(what.file, "utf8").split("\n").slice(0, 2).join("\n")); throw new Error("no network") } return run(name, what) }, () => {}) }).toThrow("no network")
    expect(db.DB.prepare("SELECT (SELECT count(*) FROM member) + (SELECT count(*) FROM home) AS n").all()).toEqual([{ n: 0 }])
  }
  restore(folder, run, () => {})
  expect(db.PHOTOS.prepare("SELECT length(full) AS size, length(small) AS small FROM photo").all()).toEqual([{ size: 100_000, small: 10 }])
  expect(db.DB.prepare("SELECT count(*) AS n FROM member").all()).toEqual([{ n: 2 }])
})

test("with more than one family it names an adult of each, and says who can make a PIN for the others", () => {
  const [N, S] = ["33333333-3333-4333-8333-333333333333", "44444444-4444-4444-8444-444444444444"], B = "55555555-5555-4555-8555-555555555555"
  const adult = (home: string, id: string, name: string, more = {}) => ({ home, id, name, role: "adult", remind: 1, remind_at: "18:30", cold: 1, removed: 0, ...more })
  put("home.json", JSON.stringify({
    home: [{ id: "home", name: "Casa nostra", tz: "Europe/Rome", removed: 0 }, { id: N, name: "Nonni", tz: "Europe/Rome", removed: 0 }, { id: S, name: "Mare", tz: "Europe/Rome", removed: 0 }],
    people: [{ id: P, name: "Elena", lang: "it" }, { id: M, name: "Paolo", lang: "it" }, { id: B, name: "Bruno", lang: "it" }], places: [], plants: [],
    // Bruno is out of the first; Elena is in two of them, and one PIN is enough for her
    members: [adult("home", M, "Paolo", { role: "young" }), adult("home", B, "Bruno", { removed: 1 }), adult("home", P, "Elena"), adult(S, B, "Bruno"), adult(N, B, "Bruno"), adult(N, P, "Elena")],
  }))
  restore(folder, run, (text) => said.push(text))
  const last = said.at(-1)!
  expect(last).toContain("\n  Casa nostra, Nonni:\n    npm run pin -- Elena\n  Mare:\n    npm run pin -- Bruno\n\n")
  expect(last).toContain("an adult of every family they are in")
})

test("a family without a name, or in the bin, is not left out", () => {
  const N = "33333333-3333-4333-8333-333333333333", who = { remind: 1, remind_at: "18:30", cold: 1, removed: 0, role: "adult" }
  put("home.json", JSON.stringify({
    home: [{ id: "home", name: null, tz: "Europe/Rome", removed: 0 }, { id: N, name: "Nonni", tz: "Europe/Rome", removed: 5 }], people: [{ id: P, name: "Elena", lang: "it" }, { id: M, name: "Anna", lang: "it" }],
    members: [{ home: "home", id: P, name: "Elena", ...who }, { home: N, id: M, name: "Anna", ...who }], places: [], plants: [],
  }))
  restore(folder, run, (text) => said.push(text))
  // called as `npm run pin` calls them
  expect(said.at(-1)).toContain("\n  Potsy:\n    npm run pin -- Elena\n  Nonni:\n    npm run pin -- Anna\n\n")
})

test("where people are nothing is written", () => {
  db.DB.exec("INSERT INTO home (id) VALUES ('home'); INSERT INTO person (id, name) VALUES ('x', 'Bruno'); INSERT INTO member (home, id, name, role) VALUES ('home', 'x', 'Bruno', 'adult')")
  expect(() => { restore(folder, run, () => {}) }).toThrow("There are people in this home")
  expect(did).toEqual(["DB ask"])
})

test("a folder that is not a copy, or a broken one, is refused before anything is asked", () => {
  put("answers/2027-04.json", "[{")
  expect(() => { restore(folder, run, () => {}) }).toThrow("answers/2027-04.json")
  rmSync(join(folder, "home.json"))
  expect(() => { restore(folder, run, () => {}) }).toThrow("home.json")
  expect(did).toEqual([])
})

test("photos are found in their folders, and those of before beside them", () => {
  put(`photos/22/${M}.jpg`, new Uint8Array(50).fill(1)); put(`photos/22/${M}.small.jpg`, new Uint8Array(5).fill(2))
  restore(folder, run, () => {})
  expect(db.PHOTOS.prepare("SELECT id, length(full) AS size FROM photo ORDER BY id").all()).toEqual([{ id: P, size: 100_000 }, { id: M, size: 50 }])
})

test("months of before there were several families go beside a home of after", () => {
  const N = "33333333-3333-4333-8333-333333333333"
  put("home.json", JSON.stringify({
    home: [{ id: "home", name: "Casa nostra", tz: "Europe/Rome" }, { id: N, name: "Nonni", tz: "Europe/Rome" }], people: [{ id: P, name: "Elena", lang: "it" }],
    members: ["home", N].map((home) => ({ home, id: P, name: "Elena", role: "adult", remind: 1, remind_at: "18:30", cold: 1, removed: 0 })), places: [], plants: [{ home: "home", id: P, name: "Basilico", pot: "small", removed: 0 }, { home: N, id: M, name: "Aloe", pot: "small", removed: 0 }],
  }))
  put("answers/2027-03.json", JSON.stringify([{ id: P, plant: P, member: P, kind: "watered", at: 5, undone: 0 }])); put("answers/2027-04.json", JSON.stringify([{ home: N, id: M, plant: M, member: P, kind: "watered", at: 6, undone: 0 }]))
  restore(folder, run, () => {})
  expect(db.DB.prepare("SELECT home, at FROM answer ORDER BY at").all()).toEqual([{ home: "home", at: 5 }, { home: N, at: 6 }])
  expect(db.DB.prepare("SELECT home FROM member ORDER BY home DESC").all()).toEqual([{ home: "home" }, { home: N }])
  expect(db.DB.prepare("PRAGMA foreign_key_check").all()).toEqual([])
})

test("everyone has their picture again; one whose file is missing, or is none, has the letter", () => {
  const A = "44444444-4444-4444-8444-444444444444", house = JSON.parse(readFileSync(join(folder, "home.json"), "utf8")) as Record<string, unknown>
  const people = [{ id: P, name: "Elena", picture: M }, { id: M, name: "Paolo", picture: "frog" }, { id: "b", name: "Bruno", picture: P }, { id: "c", name: "Carla", picture: "../../x' --" }, { id: "d", name: "Dario", picture: A }, { id: "e", name: "Ada" }]
  put("home.json", JSON.stringify({ ...house, people })); put(`people/${M}.jpg`, new Uint8Array(40_000).fill(200)); put(`people/${A}.jpg`, new Uint8Array(45_001))
  // cut off after the first time, it is run again
  for (let i = 0; i < 2; i++) { db.DB.exec("DELETE FROM member"); restore(folder, run, () => {}) }
  expect(db.DB.prepare("SELECT name, picture FROM person ORDER BY name").all()).toEqual([{ name: "Ada", picture: null }, { name: "Bruno", picture: null }, { name: "Carla", picture: null }, { name: "Dario", picture: null }, { name: "Elena", picture: M }, { name: "Paolo", picture: "frog" }])
  expect(db.DB.prepare("SELECT id, person, length(bytes) AS size, copied FROM portrait").all()).toEqual([{ id: M, person: P, size: 40_000, copied: 2 }])
  expect(db.DB.prepare("PRAGMA foreign_key_check").all()).toEqual([])
})
