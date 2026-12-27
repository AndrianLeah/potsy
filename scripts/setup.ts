// Puts Potsy online on the owner's Cloudflare account, and later updates it: npm run setup, on a PC or as the deploy command of a fork.
// It can be run again at any time: what is already there is found and kept, and it goes on from where it stopped.
import { spawn } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { newKeys } from "./keys.ts"

/** The world outside, so that a test can play it. */
export interface Shell {
  /** Runs one of the project's tools. A secret only ever goes in as `input`: a command can be seen by other programs. */
  run(line: string[], input?: string): Promise<{ ok: boolean; out: string }>
  /** wrangler.jsonc: it names the databases and has no ids, since Wrangler finds them by name. Nothing is ever written there: a fork that changes cannot be brought up to date with one click. */
  config(): string
  /** Cloudflare itself runs this, after a push to the owner's fork: nobody is there to sign in, and there is no `.dev.vars`. */
  builds: boolean
  /** `.dev.vars`, where the owner keeps the keys of this PC. */
  local(): string
  alive(url: string): Promise<boolean>
  /** What GitHub says of a repository to whoever has this key. */
  repo(name: string, key: string): Promise<"private" | "public" | "closed">
  say(text: string): void
}

const DATABASE = /"database_name": "([^"]+)"/g
/** 16 letters and numbers that cannot be mistaken for one another: it is typed on a phone, once. */
function newCode(): string {
  const from = "abcdefghjkmnpqrstuvwxyz23456789", out: string[] = []
  while (out.length < 16) for (const n of crypto.getRandomValues(new Uint8Array(16))) if (n < 248 && out.length < 16) out.push(from[n % 31]!)
  return out.join("").replace(/.{4}(?=.)/g, "$&-")
}

export async function setup(shell: Shell): Promise<void> {
  const must = async (line: string[], input?: string) => { const r = await shell.run(line, input); if (!r.ok) throw new Error(`${line.slice(0, 4).join(" ")} did not work:\n${r.out}`); return r.out }
  const json = async <T>(line: string[]) => { const out = await must(line); return JSON.parse(out.slice(out.indexOf("["))) as T }

  shell.say("1/5  Cloudflare…")
  if (!(await shell.run(["wrangler", "whoami", "--json"])).ok) {
    if (shell.builds) throw new Error("This build may not enter your Cloudflare account. In the Worker's Settings, Build, choose an API token, or make a new one.")
    await must(["wrangler", "login"])
  }
  shell.say("2/5  Building the app…")
  await must(["vite", "build"])

  shell.say("3/5  The databases…")
  const there = new Set((await json<{ name: string }[]>(["wrangler", "d1", "list", "--json"])).map((d) => d.name))
  for (const [, name] of shell.config().matchAll(DATABASE)) if (!there.has(name!)) await must(["wrangler", "d1", "create", name!])
  for (const db of ["DB", "PHOTOS"]) await must(["wrangler", "d1", "migrations", "apply", db, "--remote"])

  shell.say("4/5  Publishing…")
  const url = /https:\/\/[\w.-]+\.workers\.dev/.exec(await must(["wrangler", "deploy"]))?.[0]
  if (!url) throw new Error("It was published, but Wrangler did not say at which address.")

  shell.say("5/5  The keys…")
  const kept = new Set((await json<{ name: string }[]>(["wrangler", "secret", "list", "--format", "json"])).map((s) => s.name))
  const [homes] = await json<{ results: { homes: number }[] }[]>(["wrangler", "d1", "execute", "DB", "--remote", "--json", "--command", "SELECT count(*) AS homes FROM home"])
  // until someone has made the home, the code is a new one each time: the old one cannot be read back
  const code = homes!.results[0]!.homes ? null : newCode(), local = (name: string) => new RegExp(`^${name}=(.+)$`, "m").exec(shell.local())?.[1]?.trim(), names = local("PLANTNET_KEY")
  // where the nightly copy goes; an address pasted from the browser is as good as its name
  const repo = local("COPY_REPO")?.replace(/^https:\/\/github\.com\/|(\.git)?\/?$/g, ""), key = local("COPY_KEY"), is = repo && key ? await shell.repo(repo, key) : undefined
  const put = {
    ...(code && { SETUP_CODE: code }),
    // new ones would silence the reminders of every phone
    ...(!(kept.has("VAPID_PUBLIC") && kept.has("VAPID_PRIVATE")) && (await newKeys())),
    ...(!kept.has("PLANTNET_KEY") && names && { PLANTNET_KEY: names }),
    // each time: a key ends, and the new one takes its place
    ...(is === "private" && { COPY_REPO: repo, COPY_KEY: key }),
  }
  if (Object.keys(put).length) await must(["wrangler", "secret", "bulk"], JSON.stringify(put))
  const add = (what: string) => (shell.builds ? `add ${what} on Cloudflare, in the Worker's Settings, Variables and Secrets, as secrets` : `put ${what} in .dev.vars and run this again`)
  if (!kept.has("PLANTNET_KEY") && !names) shell.say(`     Photos will not give names yet: ${add("PLANTNET_KEY")}.`)
  if (is === "private") shell.say(`     Every night at three a backup goes to ${repo}. If there has been none yet, the first one comes within half an hour.`)
  else if (is === "public") shell.say(`     No backups: ${repo} is public, and everyone could read them. Make it private on GitHub and run this again.`)
  else if (is === "closed") shell.say(`     No backups: the key does not open ${repo}. Check COPY_REPO and COPY_KEY in .dev.vars and run this again.`)
  else if (!(kept.has("COPY_REPO") && kept.has("COPY_KEY"))) shell.say(`     There will be no backups yet: ${add("COPY_REPO and COPY_KEY")}. README.md says how to get them.`)

  shell.say((await shell.alive(url)) ? `\nPotsy is online: ${url}` : `\nPublished, but it does not answer yet. Try in a minute: ${url}`)
  if (code) shell.say(`\nTo make the home, open this on your phone: ${url}/new\nSetup code: ${code}\n\nThe code works once. If you lose it before, ${shell.builds ? "retry this build" : "run this again"} for a new one.`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const TOOLS: Record<string, string> = { wrangler: "node_modules/wrangler/bin/wrangler.js", vite: "node_modules/vite/bin/vite.js" }
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
  await setup({
    run: ([tool, ...args], input) => new Promise((done) => {
      const seen = args[0] === "login"
      const p = spawn(process.execPath, [TOOLS[tool!]!, ...args], { stdio: seen ? "inherit" : "pipe", env: { ...process.env, WRANGLER_HIDE_BANNER: "true", ...(!seen && { CI: "1" }) } })
      let out = "", wrong = ""
      p.stdout?.on("data", (d) => (out += d)); p.stderr?.on("data", (d) => (wrong += d))
      p.stdin?.end(input ?? "")
      p.on("close", (exit) => done({ ok: !exit, out: exit ? wrong || out : out }))
    }),
    config: () => readFileSync("wrangler.jsonc", "utf8"),
    builds: process.env.WORKERS_CI === "1",
    local: () => (existsSync(".dev.vars") ? readFileSync(".dev.vars", "utf8") : ""),
    async alive(url) {
      for (let i = 0; i < 10; i++) { if ((await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(5000) }).catch(() => null))?.ok) return true; await wait(2000) }
      return false
    },
    async repo(name, key) {
      const r = await fetch(`https://api.github.com/repos/${name}`, { headers: { authorization: `Bearer ${key}`, accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(10_000) }).catch(() => null)
      return r?.ok ? (((await r.json()) as { private: boolean }).private ? "private" : "public") : "closed"
    },
    say: (text) => console.log(text),
  }).catch((e: Error) => { console.error(`\n${e.message}\n\nNothing is lost: ${process.env.WORKERS_CI ? "retry the build" : "run npm run setup again"} to go on.`); process.exit(1) })
}
