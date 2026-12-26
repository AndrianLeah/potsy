// Every night: the whole home as text anyone can read, and its photos, into a private repository of the owner's on GitHub.
import { localTime } from "../shared/day.ts"
import type { Env } from "./env.ts"
import { type Handler, Refused, signedIn } from "./http.ts"
import { KEPT, photoPath } from "./restore.ts"

interface File { path: string; content?: string; sha?: string }
interface Home { tz: string; copied: number | null; copied_rev: number; photos: number }

/** SQLite writes the text itself, one row on each line: put together here, years of answers would take longer than the free 10 ms. */
const lines = (table: keyof typeof KEPT) => `'[' || char(10) || coalesce(group_concat(json_object(${KEPT[table].map((c) => `'${c}', ${c}`).join(", ")}), ',' || char(10) ORDER BY id), '') || char(10) || ']'`
const HOUSE = `SELECT '{' || char(10) || ${(["home", "member", "place", "plant"] as const).map((t) => `'"${t === "home" ? t : `${t}s`}": ' || (SELECT ${lines(t)} FROM ${t})`).join(" || ',' || char(10) || ")} || char(10) || '}' || char(10) AS text`
/** A file for each month of answers and each year of weather, of those in which something changed after ?1. */
const parts = (table: "answer" | "weather", part: string) => `SELECT ${part} AS name, ${lines(table)} || char(10) AS text FROM ${table} WHERE ${part} IN (SELECT ${part} FROM ${table} WHERE rev > ?1) GROUP BY 1`
const ANSWERS = parts("answer", "strftime('%Y-%m', at / 1000, 'unixepoch')"), WEATHER = parts("weather", "substr(id, 1, 4)")
const PHOTOS = `SELECT ${lines("photo")} || char(10) AS text FROM photo`

/** The text of what changed after `since`, and the change it goes up to: all of one moment. */
async function texts(env: Env, since: number): Promise<{ rev: number; files: Record<string, string> }> {
  const [counter, house, answers, weather] = (await env.DB.batch<{ rev: number; name: string; text: string }>([
    env.DB.prepare("SELECT rev FROM counter"), env.DB.prepare(HOUSE), env.DB.prepare(ANSWERS).bind(since), env.DB.prepare(WEATHER).bind(since),
  ])).map((r) => r.results)
  const named = (folder: string, rows: { name: string; text: string }[]) => rows.map((r) => [`${folder}/${r.name}.json`, r.text] as const)
  return { rev: counter![0]!.rev, files: { "home.json": house![0]!.text, ...Object.fromEntries([...named("answers", answers!), ...named("weather", weather!)]) } }
}

const README = `# A copy of Potsy

Potsy writes here every night: what is in the home, its answers month by month, the weather and the photos.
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
  const root = await ask<{ tree: { path: string }[] }>("GET", `git/trees/${tree}`)
  return {
    /** It has a copy already: what did not change can stay out. */
    known: root.tree.some((f) => f.path === "home.json"),
    /** Keeps the bytes; they belong to no file yet. */
    keep: async (base64: string): Promise<string> => (await ask<{ sha: string }>("POST", "git/blobs", `{"encoding":"base64","content":"${base64}"}`)).sha,
    /** All of these files or none, on top of whatever is there. The same again leaves no trace. */
    async put(files: File[], message: string): Promise<void> {
      const made = await ask<{ sha: string }>("POST", "git/trees", JSON.stringify({ base_tree: tree, tree: files.map((f) => ({ ...f, mode: "100644", type: "blob" })) }))
      if (made.sha === tree) return
      const commit = await ask<{ sha: string }>("POST", "git/commits", JSON.stringify({ message, tree: made.sha, parents: [head] }))
      // refused if someone wrote there meanwhile: the next run starts from theirs
      await ask("PATCH", `git/refs/${branch}`, JSON.stringify({ sha: commit.sha }))
      tree = made.sha; head = commit.sha
    },
  }
}

/** What D1 gives for free. */
const SPACE = 500_000_000
/** How full the photos' database is, in hundredths, for Settings to say so in time. */
async function measure(env: Env, home: Home): Promise<void> {
  const { meta } = await env.PHOTOS.prepare("SELECT 1").run(), full = Math.round(((meta.size_after ?? 0) / SPACE) * 100)
  if (full !== home.photos) await tell(env, "photos", full)
}
const tell = (env: Env, column: "photos" | "copied", value: number) => env.DB.batch([env.DB.prepare("UPDATE counter SET rev = rev + 1"), env.DB.prepare(`UPDATE home SET rev = (SELECT rev FROM counter), ${column} = ?`).bind(value)])

const NIGHT = 3 * 60
/** The first one at once, then every day from three at night; one that was cut short goes on in the next run. */
function isTime(home: Home, at: number): boolean {
  if (home.copied === null) return true
  const now = localTime(new Date(at), home.tz)
  return now.minutes >= NIGHT && localTime(new Date(home.copied), home.tz).day !== now.day
}
/** In one run: more would take longer than the free 10 ms. */
const AT_ONCE = 3
/** Never fails: what did not work is tried again in half an hour. The phones hear only of a copy that is whole. */
export async function copy(env: Env, at: number): Promise<void> {
  try {
    const home = await env.DB.prepare("SELECT tz, copied, copied_rev, photos FROM home").first<Home>()
    if (!home) return
    await measure(env, home)
    if (!env.COPY_REPO || !env.COPY_KEY || !isTime(home, at)) return
    const repo = await repository(env), { day } = localTime(new Date(at), home.tz)
    // a new repository in place of the old one gets everything
    if (!repo.known) await env.PHOTOS.prepare("UPDATE photo SET copied = 0 WHERE copied = 1").run()

    // the text first, by itself: whatever happens to a photo, it is there
    const { rev, files } = await texts(env, repo.known ? home.copied_rev : 0)
    await repo.put(Object.entries(files).map(([path, content]) => ({ path, content })), day)
    await env.DB.prepare("UPDATE home SET copied_rev = ?").bind(rev).run()

    const { results: photos } = await env.PHOTOS.prepare("SELECT id, hex(small) AS small, hex(full) AS full FROM photo WHERE copied = 0 LIMIT ?").bind(AT_ONCE).all<{ id: string; small: string; full: string }>()
    if (photos.length) {
      const here = photos.map(() => "?").join(", "), ids = photos.map((p) => p.id), kept: File[] = []
      for (const p of photos) for (const [bytes, small] of [[p.small, true], [p.full, false]] as const) kept.push({ path: photoPath(p.id, small), sha: await repo.keep(Uint8Array.fromHex(bytes).toBase64()) })
      const list = await env.PHOTOS.prepare(`${PHOTOS} WHERE copied = 1 OR id IN (${here})`).bind(...ids).first<{ text: string }>()
      await repo.put([...kept, { path: "photos.json", content: list!.text }], `${day}, photos`)
      await env.PHOTOS.prepare(`UPDATE photo SET copied = 1 WHERE id IN (${here})`).bind(...ids).run()
    }
    if (!(await env.PHOTOS.prepare("SELECT 1 FROM photo WHERE copied = 0 LIMIT 1").first())) await tell(env, "copied", at)
  } catch (e) { console.warn("copy", String(e)) }
}

/** Everything in the same files, for an adult who wants it in their own hands; the phone asks for each photo by itself. */
const all: Handler = async (c) => {
  if (signedIn(c).role !== "adult") throw new Refused(403, "adults-only")
  const [{ files }, list, photos] = await Promise.all([texts(c.env, 0), c.env.PHOTOS.prepare(PHOTOS).first<{ text: string }>(), c.env.PHOTOS.prepare("SELECT id FROM photo").all<{ id: string }>()])
  return Response.json({ files: { ...files, "photos.json": list!.text }, photos: photos.results.map((p) => p.id) })
}
export const copyRoutes: Record<string, Handler> = { "GET /api/copy": all }
