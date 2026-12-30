// Every night: the whole home as text anyone can read, and its photos, into a private repository of the owner's on GitHub.
import { localTime } from "../shared/day.ts"
import { sweep } from "./bin.ts"
import { COUNT, REV } from "./count.ts"
import type { Env } from "./env.ts"
import { every } from "./families.ts"
import { adult, type Handler, Refused } from "./http.ts"
import { KEPT, photoPath, photoPaths, portraitPath } from "./restore.ts"
import { GONE } from "./sync.ts"

interface File { path: string; content?: string; /** Of what is kept already; null takes the file away. */ sha?: string | null }
interface Home { tz: string; copied: number | null; photos: number }

type Kept = keyof typeof KEPT
/** Which rows of a table: a piece of a statement, where ?1 is the family. */
type Only = (table: Kept) => string
const NIGHTLY = every("the copy of the night holds them all"), ALL: Only = () => `true ${NIGHTLY}`
const ONE: Only = (table) => (table === "home" ? "id = ?1" : table === "person" ? "id IN (SELECT id FROM member WHERE home = ?1)" : "home = ?1")
/** What is told of the people of one family: the picture of whoever went out of it is no longer for the others. */
const ONES = "(SELECT id, name, lang, CASE WHEN id IN (SELECT id FROM member WHERE home = ?1 AND removed = 0) THEN picture END AS picture FROM person)"
/** A statement about all of them has no ?1 to fill in. */
const bound = (db: D1Database, sql: string, home: string | null) => (home === null ? db.prepare(sql) : db.prepare(sql).bind(home))

/** SQLite writes the text itself, one row on each line: put together here, years of answers would take longer than the free 10 ms. */
const lines = (table: Kept) => `'[' || char(10) || coalesce(group_concat(json_object(${KEPT[table].map((c) => `'${c}', ${c}`).join(", ")}), ',' || char(10) ORDER BY ${(KEPT[table] as readonly string[]).includes("home") ? "home, id" : "id"}), '') || char(10) || ']'`
const house = (only: Only) => `SELECT 'home.json' AS file, '{' || char(10) || ${([["home", "home"], ["people", "person"], ["members", "member"], ["places", "place"], ["plants", "plant"]] as const).map(([name, t]) => `'"${name}": ' || (SELECT ${lines(t)} FROM ${t === "person" && only === ONE ? ONES : t} WHERE ${only(t)}${t === "plant" ? ` AND NOT (${GONE})` : ""})`).join(" || ',' || char(10) || ")} || char(10) || '}' || char(10) AS text`
/** Answers have a file for each month, the weather one for each year. */
const MONTH = "'answers/' || strftime('%Y-%m', at / 1000, 'unixepoch') || '.json'", YEAR = "'weather/' || substr(id, 1, 4) || '.json'"
const partsOf = (only: Only) => ([["answer", MONTH], ["weather", YEAR]] as const).map(([table, file]) => `SELECT ${file} AS file, ${lines(table)} || char(10) AS text FROM ${table} WHERE ${only(table)} AND ${file} IN (SELECT value FROM json_each(?2)) GROUP BY 1`)
const photoList = (only: Only) => `SELECT ${lines("photo")} || char(10) AS text FROM photo WHERE ${only("photo")}`

/** The text of these files, of all those among them that have something in them. */
async function texts(env: Env, files: string[], home: string | null): Promise<Record<string, string>> {
  const only = home === null ? ALL : ONE
  const found = await env.DB.batch<{ file: string; text: string }>([...(files.includes("home.json") ? [bound(env.DB, house(only), home)] : []), ...partsOf(only).map((sql) => env.DB.prepare(sql).bind(home, JSON.stringify(files)))])
  return Object.fromEntries(found.flatMap((r) => r.results.map((f) => [f.file, f.text])))
}
/** The files of answers and weather there are. */
const names = async (env: Env, home: string | null) => { const only = home === null ? ALL : ONE; return (await bound(env.DB, `SELECT DISTINCT ${MONTH} AS file FROM answer WHERE ${only("answer")} UNION SELECT DISTINCT ${YEAR} FROM weather WHERE ${only("weather")} ORDER BY 1`, home).all<{ file: string }>()).results.map((r) => r.file) }

/** The last change the repository has. None, where it is not as we left it: another one, an older version of it, someone wrote there; and none where a plant has to go, which can be in any file. A photo that has to go is noted when it goes: see `sweep`. */
const SINCE = `(SELECT CASE WHEN copied_head IS ?1 AND NOT EXISTS (SELECT 1 FROM plant WHERE ${GONE} AND rev > copied_rev ${NIGHTLY}) THEN copied_rev ELSE 0 END FROM counter)`
const owe = (what: string, where: string) => `INSERT OR REPLACE INTO owed (file, rev) SELECT DISTINCT ${what}, ${REV} ${where}`
/** Before a family is deleted: the files its rows are in are to be written again, its photos to go, and all of it from the older versions too. */
export const oweFamily = (env: Env, home: string): D1PreparedStatement[] => [
  ...[owe(MONTH, "FROM answer WHERE home = ?"), owe(YEAR, "FROM weather WHERE home = ?")].map((sql) => env.DB.prepare(sql).bind(home)), ...["'all'", "'history'"].map((what) => env.DB.prepare(owe(what, ""))),
]
/** Writes down what the repository misses, with what was left from the last run. All in one step: whatever changes after it is seen by the next one. */
async function plan(env: Env, head: string): Promise<{ rev: number; owed: string[] }> {
  const done = await env.DB.batch<{ rev: number; file: string }>([
    ...[
      // what is there and should not be
      owe("'all'", `WHERE ${SINCE} = 0`),
      // what is gone for good is to be gone from the older versions too
      owe("'history'", `FROM plant WHERE ${GONE} AND ${SINCE} = 0 ${NIGHTLY}`),
      owe(MONTH, `FROM answer WHERE rev > ${SINCE} ${NIGHTLY}`), owe(YEAR, `FROM weather WHERE rev > ${SINCE} ${NIGHTLY}`),
      "UPDATE counter SET copied_rev = rev, copied_head = ?1",
    ].map((sql) => env.DB.prepare(sql).bind(head)),
    env.DB.prepare("SELECT rev FROM counter"), env.DB.prepare("SELECT file FROM owed ORDER BY file"),
  ])
  return { rev: done.at(-2)!.results[0]!.rev, owed: done.at(-1)!.results.map((r) => r.file) }
}
/** These are written, unless they changed again since, and this is the repository as we leave it. */
const paid = (env: Env, files: string[], rev: number, head: string) => env.DB.batch([
  env.DB.prepare("DELETE FROM owed WHERE rev <= ? AND file IN (SELECT value FROM json_each(?))").bind(rev, JSON.stringify(files)), env.DB.prepare("UPDATE counter SET copied_head = ?").bind(head),
])

const README = `# A copy of Potsy

Potsy writes here every night: what is in the home, its answers month by month, the weather, the photos and the pictures of the people.
Any program opens these files. To put everything back into an empty Potsy, download this folder and run, where Potsy's code is:

    npm run restore -- <this folder>
`
class Trouble extends Error { constructor(readonly status: number, what: string) { super(`${what}: ${status}`) } }

/** The repository, as far as it is needed here. */
async function repository(env: Env) {
  async function ask<T>(method: string, path: string, body?: string): Promise<T> {
    const r = await fetch(`https://api.github.com/repos/${env.COPY_REPO}${path && "/"}${path}`, {
      method, body, signal: AbortSignal.timeout(20_000),
      // GitHub answers nobody who does not say a name
      headers: { authorization: `Bearer ${env.COPY_KEY}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "nightly-copy" },
    })
    if (!r.ok) throw new Trouble(r.status, `${method} ${path}`)
    return r.json()
  }
  const about = await ask<{ private: boolean; default_branch: string }>("GET", "")
  // names and the place of the home are not for everyone
  if (!about.private) throw new Error("the repository is public")
  const branch = `heads/${about.default_branch}`, newest = () => ask<{ object: { sha: string } }>("GET", `git/ref/${branch}`)
  const { object } = await newest().catch(async (e: unknown) => {
    if (!(e instanceof Trouble && (e.status === 404 || e.status === 409))) throw e
    // just made, without a first file nothing else can be written
    await ask("PUT", "contents/README.md", JSON.stringify({ message: "What this is", content: new TextEncoder().encode(README).toBase64() }))
    return newest()
  })
  let head = object.sha, { sha: tree } = (await ask<{ tree: { sha: string } }>("GET", `git/commits/${head}`)).tree
  const write = async (made: string, message: string, parents: string[]) => (await ask<{ sha: string }>("POST", "git/commits", JSON.stringify({ message, tree: made, parents }))).sha
  const point = async (to: string, force: boolean) => { await ask("PATCH", `git/refs/${branch}`, JSON.stringify({ sha: to, force })); head = to }
  return {
    /** Its newest version. */
    get head() { return head },
    /** Keeps the bytes; they belong to no file yet. */
    keep: async (base64: string): Promise<string> => (await ask<{ sha: string }>("POST", "git/blobs", `{"encoding":"base64","content":"${base64}"}`)).sha,
    /** Every file of a copy that is there. */
    files: async (): Promise<Set<string>> => new Set((await ask<{ tree: { path: string }[] }>("GET", `git/trees/${tree}?recursive=1`)).tree.map((f) => f.path).filter((p) => /^((home|photos)\.json|(answers|weather)\/[^/]+\.json|people\/[^/]+\.jpg|photos\/(\w\w\/)?[^/]+\.jpg)$/.test(p))),
    /** All of these files or none, on top of whatever is there. The same again leaves no trace. */
    async put(files: File[], message: string): Promise<void> {
      const made = await ask<{ sha: string }>("POST", "git/trees", JSON.stringify({ base_tree: tree, tree: files.map((f) => ({ ...f, mode: "100644", type: "blob" })) }))
      if (made.sha === tree) return
      // refused if someone wrote there meanwhile: the next run starts from theirs
      await point(await write(made.sha, message, [head]), false)
      tree = made.sha
    },
    /** The files stay as they are, their older versions do not. */
    async startAgain(message: string): Promise<void> {
      const first = await write(tree, message, [])
      if ((await newest()).object.sha !== head) throw new Error("the repository moved on")
      await point(first, true)
    },
  }
}

/** What D1 gives for free. */
const SPACE = 500_000_000
/** How full the photos' database is, in hundredths, for Settings to say so in time. */
async function measure(env: Env, home: Home): Promise<void> {
  // of the photos themselves: the room of one that is gone is used again, but the database does not get smaller
  const { size } = (await env.PHOTOS.prepare(`SELECT total(length(small) + length(full)) AS size FROM photo ${every("they share the room there is")}`).first<{ size: number }>())!, full = Math.round((size / SPACE) * 100)
  if (full !== home.photos) await tell(env, "photos", full)
}
const tell = (env: Env, column: "photos" | "copied", value: number) => env.DB.batch([env.DB.prepare(COUNT), env.DB.prepare(`UPDATE home SET rev = ${REV}, ${column} = ? ${NIGHTLY}`).bind(value)])

const NIGHT = 3 * 60
/** The first one at once, then every day from three at night; one that was cut short goes on in the next run. */
function isTime(home: Home, at: number): boolean {
  if (home.copied === null) return true
  const now = localTime(new Date(at), home.tz)
  return now.minutes >= NIGHT && localTime(new Date(home.copied), home.tz).day !== now.day
}
/** With the last family gone, what it left there still has to go. */
const NOBODY: Home = { tz: "UTC", copied: null, photos: 0 }
const toClear = async (env: Env) => ((await env.DB.prepare("SELECT 1 FROM owed LIMIT 1").first()) ? NOBODY : undefined)
/** In one run, files of text and photos: more would take longer than the free 10 ms. */
const FILES = 5, AT_ONCE = 3
/** Sends some of the pictures of people that are still to go. Whether there were any. */
async function people(env: Env, repo: Awaited<ReturnType<typeof repository>>, day: string): Promise<boolean> {
  // read and marked at once, as on its way: from now on it may be there, whatever happens, and whoever takes it away knows
  const { results: faces } = await env.DB.prepare("UPDATE portrait SET copied = 2 WHERE id IN (SELECT id FROM portrait WHERE copied <> 1 LIMIT ?) RETURNING id, hex(bytes) AS bytes").bind(AT_ONCE).all<{ id: string; bytes: string }>(), files: File[] = []
  if (!faces.length) return false
  for (const p of faces) files.push({ path: portraitPath(p.id), sha: await repo.keep(Uint8Array.fromHex(p.bytes).toBase64()) })
  await repo.put(files, `${day}, people`)
  await env.DB.prepare("UPDATE portrait SET copied = 1 WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(faces.map((p) => p.id))).run()
  return true
}

/** Never fails: what did not work is tried again in half an hour. The phones hear only of a copy that is whole. */
export async function copy(env: Env, at: number): Promise<void> {
  try {
    const home = await env.DB.prepare(`SELECT tz, copied, photos FROM home ORDER BY rowid LIMIT 1 ${NIGHTLY}`).first<Home>() ?? (await toClear(env))
    if (!home) return
    await measure(env, home)
    if (!env.COPY_REPO || !env.COPY_KEY || !isTime(home, at)) return
    const repo = await repository(env), { day } = localTime(new Date(at), home.tz)
    // a photo taken away a moment ago; one that goes from here on is taken out by the next copy
    await sweep(env)
    const { rev, owed } = await plan(env, repo.head)

    // the text first, by itself: whatever happens to a photo, it is there
    const parts = owed.filter((f) => f.includes("/")), now = parts.slice(0, FILES), out: File[] = [], done = [...now]
    const files = await texts(env, ["home.json", ...now], null)
    if (owed.includes("all")) {
      const there = await repo.files(), faces = (await env.DB.prepare("SELECT id FROM portrait").all<{ id: string }>()).results.map((p) => p.id), photos = (await env.PHOTOS.prepare(`SELECT id FROM photo ${NIGHTLY}`).all<{ id: string }>()).results.map((p) => p.id)
      const wanted = new Set(["home.json", "photos.json", ...(await names(env, null)), ...faces.map(portraitPath), ...photos.flatMap((p) => [...photoPaths(p, true), ...photoPaths(p)])])
      await env.DB.prepare("UPDATE portrait SET copied = id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(faces.filter((p) => there.has(portraitPath(p))))).run()
      await env.PHOTOS.prepare(`UPDATE photo SET copied = id IN (SELECT value FROM json_each(?)) ${NIGHTLY}`).bind(JSON.stringify(photos.filter((p) => [true, false].every((small) => photoPaths(p, small).some((path) => there.has(path)))))).run()
      if (there.has("photos.json")) files["photos.json"] = (await env.PHOTOS.prepare(`${photoList(ALL)} AND copied = 1`).first<{ text: string }>())!.text
      for (const path of there) if (!wanted.has(path)) out.push({ path, sha: null })
      done.push("all")
      // no copy was there yet: its older versions are someone else's, and have none of our plants
      if (!there.has("home.json")) done.push("history")
    }
    await repo.put([...Object.entries(files).map(([path, content]) => ({ path, content })), ...out], day)
    await paid(env, done, rev, repo.head)
    if (parts.length >= FILES) return

    // where people had something to send, the photos of the plants go with the next run
    if (await people(env, repo, day)) { await paid(env, [], rev, repo.head); return }

    const { results: photos } = await env.PHOTOS.prepare(`SELECT id, hex(small) AS small, hex(full) AS full FROM photo WHERE copied <> 1 LIMIT ? ${NIGHTLY}`).bind(AT_ONCE).all<{ id: string; small: string; full: string }>()
    if (photos.length) {
      const here = photos.map(() => "?").join(", "), ids = photos.map((p) => p.id), kept: File[] = []
      // on its way: from now on it may be there, whatever happens
      await env.PHOTOS.prepare(`UPDATE photo SET copied = 2 WHERE id IN (${here}) ${NIGHTLY}`).bind(...ids).run()
      for (const p of photos) for (const [bytes, small] of [[p.small, true], [p.full, false]] as const) kept.push({ path: photoPath(p.id, small), sha: await repo.keep(Uint8Array.fromHex(bytes).toBase64()) })
      const list = await env.PHOTOS.prepare(`${photoList(ALL)} AND (copied = 1 OR id IN (${here}))`).bind(...ids).first<{ text: string }>()
      await repo.put([...kept, { path: "photos.json", content: list!.text }], `${day}, photos`)
      await env.PHOTOS.prepare(`UPDATE photo SET copied = 1 WHERE id IN (${here}) ${NIGHTLY}`).bind(...ids).run()
      await paid(env, [], rev, repo.head)
    }
    if (await env.PHOTOS.prepare(`SELECT 1 FROM photo WHERE copied <> 1 LIMIT 1 ${NIGHTLY}`).first()) return
    if (owed.includes("history") && !done.includes("history")) { await repo.startAgain(day); await paid(env, ["history"], rev, repo.head) }
    await tell(env, "copied", at)
  } catch (e) { console.warn("copy", String(e)) }
}

/** The open family in the same files, for an adult who wants it in their own hands; the phone asks for each month and each photo by itself. */
const all: Handler = async (c) => {
  const { home } = adult(c)
  const [files, parts, list, ids, faces] = await Promise.all([texts(c.env, ["home.json"], home), names(c.env, home), c.env.PHOTOS.prepare(photoList(ONE)).bind(home).first<{ text: string }>(), c.env.PHOTOS.prepare("SELECT id FROM photo WHERE home = ?").bind(home).all<{ id: string }>(),
    c.env.DB.prepare("SELECT p.id FROM portrait p JOIN member m ON m.home = ? AND m.id = p.person AND m.removed = 0").bind(home).all<{ id: string }>()])
  return Response.json({ files: { ...files, "photos.json": list!.text }, parts, photos: ids.results.map((p) => p.id), people: faces.results.map((p) => p.id) })
}
/** A month of answers, "2027-04", or a year of weather, "2027". */
const some: Handler = async (c, name) => {
  const { home } = adult(c), [text] = Object.values(await texts(c.env, [`${name.length > 4 ? "answers" : "weather"}/${name}.json`], home))
  if (!text) throw new Refused(404, "unknown")
  return new Response(text, { headers: { "content-type": "application/json" } })
}
export const copyRoutes: Record<string, Handler> = { "GET /api/copy": all, "GET /api/copy/": some }
