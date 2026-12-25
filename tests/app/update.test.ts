// Moving from one published version to the next, with the real build and a small server that can be caught halfway.
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type Browser, chromium, type Page } from "playwright-core"
import { build } from "vite"
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest"

const TYPES: Record<string, string> = { js: "text/javascript", css: "text/css", html: "text/html", woff2: "font/woff2", png: "image/png", webmanifest: "application/manifest+json" }
const old = { page: readFileSync("dist/index.html", "utf8"), sw: readFileSync("dist/sw.js", "utf8") }
const script = /\/assets\/index-[\w-]+\.js/.exec(old.page)![0], next = "/assets/index-NEXT.js"
const renew = (s: string) => s.replaceAll(script, next).replace(/app-[\da-f]{12}|[\da-f]{12}/, (v) => v.replace(/[\da-f]{12}/, "a".repeat(12)))

let server: Server, browser: Browser, url = ""
/** What the machines answer: the worker, the page and the script may be of different versions for some seconds. */
let live = { sw: "old", page: "old", script: "old" }
beforeAll(async () => {
  server = createServer((q, r) => {
    const path = new URL(q.url!, "http://x").pathname, send = (type: string, body: string | Buffer, status = 200) => r.writeHead(status, { "content-type": type }).end(body)
    const page = live.page === "old" ? old.page : renew(old.page)
    if (path.startsWith("/api/")) return send("application/json", '{"error":"signed-out","home":true}', 401)
    if (path === "/sw.js") return send(TYPES.js!, live.sw === "old" ? old.sw : renew(old.sw))
    if (path === "/") return send(TYPES.html!, page)
    if (path === next) return live.script === "old" ? send(TYPES.html!, page) : send(TYPES.js!, `document.title = "next";\n${readFileSync(`dist${script}`, "utf8")}`)
    if (path === script && live.script !== "old") return send(TYPES.html!, page)
    try { send(TYPES[path.split(".").pop()!] ?? "text/plain", readFileSync(`dist${path}`)) } catch { send(TYPES.html!, page) }
  }).listen(0)
  url = `http://localhost:${(server.address() as AddressInfo).port}`
  browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--disable-gpu"] })
}, 30_000)
afterAll(async () => { await browser?.close(); server?.close() })
beforeEach(() => { live = { sw: "old", page: "old", script: "old" } })

async function installed(): Promise<Page> {
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.goto(url)
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  return page
}
/** Looks for a new version, as each opening does, and waits until it is in place or given up. */
const look = (page: Page) => page.evaluate(async () => {
  const r = (await navigator.serviceWorker.getRegistration())!
  await r.update().catch(() => {})
  const fresh = r.installing ?? r.waiting
  if (fresh) await new Promise<void>((done) => { const see = () => { if (["activated", "redundant"].includes(fresh.state)) done() }; fresh.addEventListener("statechange", see); see() })
})
const works = async (page: Page, title: string) => { await page.reload(); await page.getByRole("heading", { name: "Vasetto" }).waitFor(); expect(await page.title()).toBe(title) }

test("a new version takes the place of the old one", async () => {
  const page = await installed()
  await works(page, "Vasetto")
  live = { sw: "new", page: "new", script: "new" }
  await look(page)
  await works(page, "next")
  expect(await page.evaluate(() => caches.keys().then((k) => k.filter((n) => n.startsWith("app-")).length))).toBe(1)
})

test.each([
  ["the script is not there yet", { sw: "new", page: "new", script: "old" }],
  ["the page is still the old one", { sw: "new", page: "old", script: "new" }],
])("caught while it is being published, %s: the old version goes on, the next opening updates", async (_, halfway) => {
  const page = await installed()
  live = halfway
  await look(page)
  await works(page, "Vasetto")
  live = { sw: "new", page: "new", script: "new" }
  await look(page)
  await works(page, "next")
})

test("a change to the security rules alone is a new version too: phones keep the rules with the page", async () => {
  const dir = mkdtempSync(join(tmpdir(), "vasetto-public-"))
  try {
    cpSync("public", dir, { recursive: true })
    const version = async () => {
      const made = (await build({ publicDir: dir, logLevel: "silent", build: { write: false } })) as unknown as { output: { fileName: string; code?: string }[] }
      return /app-[\da-f]{12}|"[\da-f]{12}"|`[\da-f]{12}`/.exec(made.output.find((f) => f.fileName === "sw.js")!.code!)![0]
    }
    const before = await version()
    expect(await version()).toBe(before)
    appendFileSync(join(dir, "_headers"), "\n/new\n  X-New: 1\n")
    expect(await version()).not.toBe(before)
  } finally { rmSync(dir, { recursive: true, force: true }) }
}, 30_000)
