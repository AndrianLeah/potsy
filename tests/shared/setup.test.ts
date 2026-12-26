import { expect, test } from "vitest"
import { type Shell, setup } from "../../scripts/setup.ts"

const CONFIG = `{
  "name": "potsy",
  // kept as it is
  "d1_databases": [
    { "binding": "DB", "database_name": "potsy", "database_id": "local", "migrations_dir": "migrations" },
    { "binding": "PHOTOS", "database_name": "potsy-photos", "database_id": "local-photos", "migrations_dir": "migrations-photos" }
  ]
}`
const ID = { potsy: "11111111-1111-4111-8111-111111111111", "potsy-photos": "22222222-2222-4222-8222-222222222222" } as Record<string, string>

/** Cloudflare, played here: what exists on it, and what it was told. */
function cloud(has: { signedIn?: boolean; databases?: string[]; secrets?: string[]; homes?: number; config?: string; local?: string; broken?: string; repo?: "private" | "public" | "closed" } = {}) {
  const databases = [...(has.databases ?? [])], secrets: Record<string, string> = Object.fromEntries((has.secrets ?? []).map((s) => [s, "from before"]))
  const did: string[] = [], said: string[] = []
  let config = has.config ?? CONFIG, signedIn = has.signedIn ?? true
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
    config: { read: () => config, write: (text) => { config = text } },
    local: () => has.local ?? "SETUP_CODE=for-this-pc-only\nPLANTNET_KEY=a-key-for-the-tests\n",
    alive: async () => true,
    repo: async (name, key) => (name === "someone/copies" && key === "github_pat_123" ? has.repo ?? "private" : "closed"),
    say: (text) => { said.push(text) },
  }
  return { shell, did, said, secrets, config: () => config, databases }
}

test("the first time it makes everything, in the order that works", async () => {
  const c = cloud({ signedIn: false })
  await setup(c.shell)
  expect(c.did).toEqual([
    "wrangler whoami --json", "wrangler login", "vite build", "wrangler d1 list --json", "wrangler d1 create potsy", "wrangler d1 create potsy-photos", "wrangler d1 list --json",
    "wrangler d1 migrations apply DB --remote", "wrangler d1 migrations apply PHOTOS --remote", "wrangler deploy", "wrangler secret list --format json", "wrangler d1 execute DB --remote --json --command SELECT count(*) AS homes FROM home", "wrangler secret bulk",
  ])
  expect(c.config()).toBe(CONFIG.replace('"local"', `"${ID.potsy}"`).replace('"local-photos"', `"${ID["potsy-photos"]}"`))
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
  const mine = CONFIG.replace('"local"', `"${ID.potsy}"`).replace('"local-photos"', `"${ID["potsy-photos"]}"`)
  const c = cloud({ databases: ["potsy", "potsy-photos"], secrets: ["SETUP_CODE", "VAPID_PUBLIC", "VAPID_PRIVATE", "PLANTNET_KEY"], homes: 1, config: mine })
  await setup(c.shell)
  expect(c.did.filter((d) => /create|login|bulk/.test(d))).toEqual([])
  expect(c.did).toContain("wrangler deploy")
  expect(Object.values(c.secrets)).toEqual(Array(4).fill("from before"))
  expect(c.config()).toBe(mine)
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
