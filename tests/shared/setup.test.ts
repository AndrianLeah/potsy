import { readFileSync } from "node:fs"
import { PassThrough } from "node:stream"
import { expect, test } from "vitest"
import { ask, fill, type Shell, setup } from "../../scripts/setup.ts"

const CONFIG = `{
  "name": "potsy",
  "d1_databases": [
    { "binding": "DB", "database_name": "potsy", "migrations_dir": "migrations" },
    { "binding": "PHOTOS", "database_name": "potsy-photos", "migrations_dir": "migrations-photos" }
  ]
}`
const ID = { potsy: "11111111-1111-4111-8111-111111111111", "potsy-photos": "22222222-2222-4222-8222-222222222222" } as Record<string, string>

/** Cloudflare, played here: what exists on it, and what it was told. */
function cloud(has: { signedIn?: boolean; databases?: string[]; secrets?: string[]; homes?: number; builds?: boolean; local?: string; broken?: string; repo?: "private" | "public" | "closed"; types?: string[] } = {}) {
  const databases = [...(has.databases ?? [])], secrets: Record<string, string> = Object.fromEntries((has.secrets ?? []).map((s) => [s, "from before"]))
  const did: string[] = [], said: string[] = []
  const asked: { question: string; hidden: boolean }[] = []
  let signedIn = has.signedIn ?? true, local = has.local ?? "SETUP_CODE=for-this-pc-only\nPLANTNET_KEY=a-key-for-the-tests\n"
  const shell: Shell = {
    async run(line, input) {
      const what = line.join(" ")
      did.push(what)
      if (has.broken && what.startsWith(has.broken)) return { ok: false, out: "it broke" }
      if (what === "wrangler whoami --json") return { ok: signedIn, out: "" }
      if (what === "wrangler login") { signedIn = true; return { ok: true, out: "" } }
      if (what === "wrangler d1 list --json") return { ok: true, out: JSON.stringify(databases.map((name) => ({ name, uuid: ID[name] }))) }
      if (what.startsWith("wrangler d1 create ")) databases.push(line.at(-1)!)
      if (what.startsWith("wrangler deploy")) return { ok: true, out: "Uploaded potsy\n  https://potsy.someone.workers.dev\n  schedule: */30 * * * *" }
      if (what.startsWith("wrangler secret list")) return { ok: true, out: JSON.stringify(Object.keys(secrets).map((name) => ({ name, type: "secret_text" }))) }
      if (what === "wrangler secret bulk") Object.assign(secrets, JSON.parse(input!))
      if (what.startsWith("wrangler d1 execute")) return { ok: true, out: `[{"results":[{"homes":${has.homes ?? 0}}],"success":true}]` }
      return { ok: true, out: "" }
    },
    config: () => CONFIG,
    builds: has.builds ?? false,
    local: () => local,
    // as the real one: a file that is not there yet starts as the example
    keep: (answers) => { local = fill(local || readFileSync(".dev.vars.example", "utf8"), answers) },
    ...(has.types && { ask: async (question: string, hidden: boolean) => { asked.push({ question, hidden }); return has.types![asked.length - 1] ?? "" } }),
    alive: async () => true,
    repo: async (name, key) => (name === "someone/copies" && key === "github_pat_123" ? has.repo ?? "private" : "closed"),
    say: (text) => { said.push(text) },
  }
  return { shell, did, said, asked, secrets, databases, local: () => local }
}

test("the first time it makes everything, in the order that works", async () => {
  const c = cloud({ signedIn: false })
  await setup(c.shell)
  expect(c.did).toEqual([
    "wrangler whoami --json", "wrangler login", "vite build", "wrangler d1 list --json", "wrangler d1 create potsy", "wrangler d1 create potsy-photos",
    "wrangler d1 migrations apply DB --remote", "wrangler d1 migrations apply PHOTOS --remote", "wrangler deploy", "wrangler secret list --format json", "wrangler d1 execute DB --remote --json --command SELECT count(*) AS homes FROM home", "wrangler secret bulk",
  ])
  expect(Object.keys(c.secrets).sort()).toEqual(["PLANTNET_KEY", "SETUP_CODE", "VAPID_PRIVATE", "VAPID_PUBLIC"])
  expect(c.secrets.PLANTNET_KEY).toBe("a-key-for-the-tests")
  expect(c.secrets.SETUP_CODE).toMatch(/^[a-z2-9]{4}(-[a-z2-9]{4}){3}$/)
  expect(c.said.join("\n")).toContain("https://potsy.someone.workers.dev")
  expect(c.said.join("\n")).toContain(c.secrets.SETUP_CODE)
})

test("no key is ever shown or put in a command", async () => {
  const c = cloud()
  await setup(c.shell)
  for (const name of ["PLANTNET_KEY", "VAPID_PRIVATE"]) expect([...c.did, ...c.said].join("\n")).not.toContain(c.secrets[name])
  expect(c.did.join("\n")).not.toContain(c.secrets.SETUP_CODE)
})

test("run again with people at home, it updates and changes no key", async () => {
  const c = cloud({ databases: ["potsy", "potsy-photos"], secrets: ["SETUP_CODE", "VAPID_PUBLIC", "VAPID_PRIVATE", "PLANTNET_KEY"], homes: 1 })
  await setup(c.shell)
  expect(c.did.filter((d) => /create|login|bulk/.test(d))).toEqual([])
  expect(c.did).toContain("wrangler deploy")
  expect(Object.values(c.secrets)).toEqual(Array(4).fill("from before"))
})

test("stopped halfway, it goes on from there: what exists is found, and a lost setup code is made anew", async () => {
  const c = cloud({ databases: ["potsy"], secrets: ["SETUP_CODE", "VAPID_PUBLIC", "VAPID_PRIVATE"] })
  await setup(c.shell)
  expect(c.did.filter((d) => d.includes("create"))).toEqual(["wrangler d1 create potsy-photos"])
  expect(c.secrets.SETUP_CODE).not.toBe("from before")
  expect([c.secrets.VAPID_PUBLIC, c.secrets.VAPID_PRIVATE, c.secrets.PLANTNET_KEY]).toEqual(["from before", "from before", "a-key-for-the-tests"])
})

test("without Pl@ntNet's key it goes online all the same, and says what is missing", async () => {
  const c = cloud({ local: "SETUP_CODE=for-this-pc-only\n" })
  await setup(c.shell)
  expect("PLANTNET_KEY" in c.secrets).toBe(false)
  expect(c.said.join("\n")).toMatch(/PLANTNET_KEY/)
})

test("what goes wrong stops it there, with the reason", async () => {
  for (const broken of ["vite build", "wrangler d1 create", "wrangler d1 migrations", "wrangler deploy", "wrangler secret list", "wrangler d1 execute", "wrangler secret bulk"]) {
    const c = cloud({ broken })
    await expect(setup(c.shell), broken).rejects.toThrow(/it broke/)
    expect(c.did.at(-1), broken).toContain(broken)
  }
})

const WITH_COPY = "PLANTNET_KEY=a\nCOPY_REPO=someone/copies\nCOPY_KEY=github_pat_123\n"
test("the repository for the copies and its key go up each time, so that a new key takes the place of the old one", async () => {
  const c = cloud({ homes: 1, databases: ["potsy", "potsy-photos"], secrets: ["PLANTNET_KEY", "VAPID_PUBLIC", "VAPID_PRIVATE", "COPY_REPO", "COPY_KEY"], local: WITH_COPY.replace("someone/copies", " https://github.com/someone/copies.git ") })
  await setup(c.shell)
  expect([c.secrets.COPY_REPO, c.secrets.COPY_KEY]).toEqual(["someone/copies", "github_pat_123"])
  expect([c.secrets.PLANTNET_KEY, c.secrets.VAPID_PUBLIC]).toEqual(["from before", "from before"])
  expect([...c.did, ...c.said].join("\n")).not.toContain("github_pat_123")
  expect(c.said.join("\n")).toContain("someone/copies")
})

test("copies never go where everyone can read them, nor where the key does not open", async () => {
  for (const [repo, says] of [["public", "is public"], ["closed", "does not open"]] as const) {
    const c = cloud({ local: WITH_COPY, repo })
    await setup(c.shell)
    expect(Object.keys(c.secrets).filter((k) => k.startsWith("COPY"))).toEqual([])
    expect(c.said.join("\n")).toContain(says)
    // the rest is online all the same
    expect(c.said.join("\n")).toContain("Potsy is online")
  }
})

test("without a repository for the copies it says so, once and only as long as there is none", async () => {
  for (const local of ["PLANTNET_KEY=a\n", "PLANTNET_KEY=a\nCOPY_REPO=someone/copies\n", "PLANTNET_KEY=a\nCOPY_KEY=github_pat_123\n"]) { const c = cloud({ local }); await setup(c.shell); expect(c.said.filter((s) => s.includes("COPY_REPO"))).toHaveLength(1) }
  const c = cloud({ secrets: ["COPY_REPO", "COPY_KEY"] })
  await setup(c.shell)
  expect(c.said.join("\n")).not.toContain("COPY_REPO")
})

test("on a PC it asks for the keys that are missing, keeps them in .dev.vars and takes them to Cloudflare", async () => {
  const c = cloud({ local: "SETUP_CODE=for-this-pc-only\n", types: ["a-typed-key", "someone/copies", "github_pat_123"] })
  await setup(c.shell)
  expect(c.asked.map((a) => a.hidden)).toEqual([true, false, true])
  expect(c.secrets).toMatchObject({ PLANTNET_KEY: "a-typed-key", COPY_REPO: "someone/copies", COPY_KEY: "github_pat_123" })
  expect(c.local()).toBe("SETUP_CODE=for-this-pc-only\nPLANTNET_KEY=a-typed-key\nCOPY_REPO=someone/copies\nCOPY_KEY=github_pat_123\n")
  expect([...c.did, ...c.said].join("\n")).not.toMatch(/a-typed-key|github_pat_123/)
})

test("what is skipped is not asked again, and without a repository there is no key to ask for", async () => {
  const c = cloud({ local: "", types: ["", ""] })
  await setup(c.shell)
  expect(c.asked).toHaveLength(2)
  expect(Object.keys(c.secrets).filter((k) => /PLANTNET|COPY/.test(k))).toEqual([])
  expect(c.said.join("\n")).toMatch(/put PLANTNET_KEY in \.dev\.vars[^]*put COPY_REPO and COPY_KEY in \.dev\.vars/)
  const again = cloud({ local: c.local(), types: [] })
  await setup(again.shell)
  expect(again.asked).toEqual([])
})

test("stopped at the second question, it asks both again", async () => {
  const c = cloud({ local: "", types: ["a-typed-key"] }), first = c.shell.ask!
  await expect(setup({ ...c.shell, ask: (q, hidden) => (c.asked.length ? Promise.reject(new Error("Stopped.")) : first(q, hidden)) })).rejects.toThrow("Stopped")
  expect(c.local()).toBe("")
})

test("it asks for nothing that Cloudflare has already", async () => {
  const c = cloud({ local: "", secrets: ["PLANTNET_KEY", "COPY_REPO", "COPY_KEY"], types: [] })
  await setup(c.shell)
  expect(c.asked).toEqual([])
})

test("answers go in their own lines, and leave the rest of the file as it was", () => {
  expect(fill("# Pl@ntNet\nPLANTNET_KEY=\n\nSETUP_CODE=mine\n", { PLANTNET_KEY: "a$&b", COPY_REPO: "" })).toBe("# Pl@ntNet\nPLANTNET_KEY=a$&b\n\nSETUP_CODE=mine\nCOPY_REPO=\n")
  expect(fill("PLANTNET_KEY=x", { COPY_REPO: "a/b" })).toBe("PLANTNET_KEY=x\nCOPY_REPO=a/b\n")
})

test("a key does not show while it is typed", async () => {
  for (const hidden of [true, false]) {
    const input = new PassThrough(), output = new PassThrough(), answer = ask("The key: ", hidden, input, output)
    input.write("  typed-by-hand \r")
    expect(await answer).toBe("typed-by-hand")
    const seen = String(output.read())
    expect(seen).toContain("The key: ")
    expect(seen.includes("typed-by-hand")).toBe(!hidden)
  }
})

test("Ctrl+C at a question stops the setup", async () => {
  const input = new PassThrough(), answer = ask("The key: ", true, input, new PassThrough())
  input.write("\u0003")
  await expect(answer).rejects.toThrow("Stopped")
})

test("the example of .dev.vars names every key, and has none", () => {
  const lines = readFileSync(".dev.vars.example", "utf8").split("\n").filter((l) => l && !l.startsWith("#"))
  expect(lines).toEqual(["PLANTNET_KEY=", "COPY_REPO=", "COPY_KEY=", "SETUP_CODE="])
})

test("built by Cloudflare from a fork, it goes online the same way and says where its keys go", async () => {
  const c = cloud({ builds: true, local: "" })
  await setup(c.shell)
  expect(c.databases).toEqual(["potsy", "potsy-photos"])
  const said = c.said.join("\n")
  expect(said).toContain(c.secrets.SETUP_CODE)
  expect(said).toContain("Variables and Secrets")
  // there is no such file, nor a terminal to run anything in
  expect(said).not.toMatch(/\.dev\.vars|run this again/)
})

test("a build without a sign-in stops with the reason: nobody is there to sign in", async () => {
  const c = cloud({ builds: true, signedIn: false })
  await expect(setup(c.shell)).rejects.toThrow(/API token/)
  expect(c.did).toEqual(["wrangler whoami --json"])
})

test("a build that may not touch the databases says what to give it", async () => {
  for (const broken of ["wrangler d1 list", "wrangler d1 create", "wrangler d1 migrations"]) {
    await expect(setup(cloud({ builds: true, broken }).shell), broken).rejects.toThrow(/it broke[^]*Account, D1, Edit/)
    await expect(setup(cloud({ broken }).shell), broken).rejects.not.toThrow(/Account, D1, Edit/)
  }
  expect(readFileSync("README.md", "utf8")).toContain("**Account**, **D1**, **Edit**")
})

test("the public file names the databases and holds no id: each installation finds its own", () => {
  const file = readFileSync("wrangler.jsonc", "utf8")
  expect([...file.matchAll(/"database_name": "([^"]+)"/g)].map((m) => m[1])).toEqual(["potsy", "potsy-photos"])
  expect(file).not.toContain("database_id")
})
