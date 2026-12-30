// Puts a copy back into an empty home: npm run restore -- <folder>   (add --local to try it on this PC)
// The folder is the repository with the backups, downloaded, or what "Download everything" gave, unpacked.
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { restoreSql } from "../server/restore.ts"
import { FIRST } from "../shared/families.ts"

/** What an upload holds at most, in characters. */
const FILE = 40_000_000
/** GitHub and Windows both put the files one folder deeper. */
export function folderOf(given: string): string {
  const inside = existsSync(join(given, "home.json")) || !existsSync(given) ? [] : readdirSync(given, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(given, d.name, "home.json")))
  return inside.length === 1 ? join(given, inside[0]!.name) : given
}
/** The text files of a folder with a copy, each by its name in it. */
export function filesOf(folder: string): Record<string, string> {
  const names = ["home.json", "photos.json", ...["answers", "weather"].flatMap((d) => (existsSync(join(folder, d)) ? readdirSync(join(folder, d)).filter((f) => f.endsWith(".json")).map((f) => `${d}/${f}`) : []))]
  return Object.fromEntries(names.filter((n) => existsSync(join(folder, n))).map((n) => [n, readFileSync(join(folder, n), "utf8")]))
}
/** Runs a file of statements, or one question, on a database. */
export type Run = (db: "DB" | "PHOTOS", what: { file: string } | { ask: string }) => { people?: number }[]

export function restore(given: string, run: Run, say: (text: string) => void): void {
  const folder = folderOf(given), files = filesOf(folder), photo = (path: string) => (existsSync(join(folder, path)) ? new Uint8Array(readFileSync(join(folder, path))) : undefined)
  // it reads all of the text before it gives the first statement: a broken copy stops here
  const statements = restoreSql(files, photo), first = statements.next()
  if (run("DB", { ask: "SELECT count(*) AS people FROM member" })[0]?.people) throw new Error("There are people in this home already. A copy goes only into an empty one, so that nothing is lost.")

  const dir = mkdtempSync(join(tmpdir(), "potsy-restore-")), file = join(dir, "restore.sql")
  try {
    let db = first.value!.db, some: string[] = [], size = 0, n = 0
    const send = () => { if (!some.length) return; writeFileSync(file, `${some.join(";\n")};\n`); run(db, { file }); say(db === "DB" ? "Plants, places, answers and weather are back." : `Photos, part ${++n}…`); some = []; size = 0 }
    for (let s = first; !s.done; s = statements.next()) {
      if (s.value.db !== db || size + s.value.sql.length > FILE) { send(); db = s.value.db }
      some.push(s.value.sql); size += s.value.sql.length
    }
    send()
  } finally { rmSync(dir, { recursive: true, force: true }) }
  say(`\nEverything is back. No device is signed in any more. ${wayIn(files["home.json"]!)}`)
}

/** Who gets the first PIN: an adult of each family, since nobody else lets anyone into it; the same one where they are in more than one. */
function wayIn(text: string): string {
  // a member of before there were several families says none: it is the first
  const { home, members } = JSON.parse(text) as { home: { id: string; name?: string | null }[]; members: { id: string; home?: string; name: string; role: string; removed: number }[] }
  const first = new Map<string, { name: string; families: string[] }>()
  for (const { id, name } of home) {
    const adults = members.filter((m) => (m.home ?? FIRST) === id && m.role === "adult" && !m.removed), one = adults.find((m) => first.has(m.id)) ?? adults[0]
    if (one) first.set(one.id, { name: one.name, families: [...(first.get(one.id)?.families ?? []), name ?? "Potsy"] })
  }
  const pin = (name: string) => `npm run pin -- ${name}`, all = [...first.values()]
  if (home.length < 2) return `To enter, make a PIN:\n\n  ${pin(all[0]?.name ?? "<name>")}\n\nThe others then get theirs in the app: Home, Family, their name.`
  return `To enter, make a PIN for an adult of each family:\n\n${all.map((a) => `  ${a.families.join(", ")}:\n    ${pin(a.name)}`).join("\n")}\n\nThe others then get theirs in the app, from an adult of every family they are in: Home, Family, their name. Whoever has none gets it here, with their own name.`
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2), local = args.includes("--local"), folder = args.filter((a) => a !== "--local").join(" ")
  if (!folder) { console.error("Which folder? For example: npm run restore -- C:\\Downloads\\potsy"); process.exit(1) }
  const run: Run = (db, what) => {
    const r = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", db, local ? "--local" : "--remote", "--json", "--yes", ..."file" in what ? ["--file", what.file] : ["--command", what.ask]], { encoding: "utf8", maxBuffer: 1e9, env: { ...process.env, WRANGLER_HIDE_BANNER: "true" } })
    if (r.status) throw new Error(r.stderr || r.stdout)
    return "ask" in what ? (JSON.parse(r.stdout.slice(r.stdout.indexOf("["))) as { results: { people: number }[] }[])[0]!.results : []
  }
  try { restore(folder, run, (text) => console.log(text)) } catch (e) { console.error(`\n${(e as Error).message}`); process.exit(1) }
}
