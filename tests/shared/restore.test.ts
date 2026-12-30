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
  expect(db.PHOTOS.prepare("SELECT id, length(full) AS size, hex(small) AS small FROM photo").all()).toEqual([{ id: P, size: 100_000, small: "03".repeat(10) }])
  expect(said.join("\n")).toContain("npm run pin -- Elena")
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
