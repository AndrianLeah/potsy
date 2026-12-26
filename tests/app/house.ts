// The real app and server on this PC, with an empty database of its own, and Chrome to drive them.
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type Browser, type BrowserContext, type BrowserContextOptions, chromium, type Page } from "playwright-core"
import { unstable_startWorker } from "wrangler"
import { newKeys } from "../../scripts/keys.ts"

export const SETUP = "a-setup-code-for-the-app-tests"
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } satisfies BrowserContextOptions
export const DEVICES = {
  iphone: { ...phone, userAgent: IPHONE },
  android: { ...phone, userAgent: ANDROID },
  computer: { viewport: { width: 1280, height: 832 } },
} satisfies Record<string, BrowserContextOptions>

export interface House {
  url: string
  browser: Browser
  /** A new device that has never seen the app. */
  device(kind: keyof typeof DEVICES, more?: BrowserContextOptions): Promise<{ page: Page; context: BrowserContext; errors: string[] }>
  close(): Promise<void>
}

export async function openHouse(): Promise<House> {
  const dir = mkdtempSync(join(tmpdir(), "potsy-"))
  for (const db of ["DB", "PHOTOS"]) {
    const made = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "migrations", "apply", db, "--local", "--persist-to", dir], { encoding: "utf8", env: { ...process.env, CI: "1" } })
    if (made.status) throw new Error(made.stderr || made.stdout)
  }
  const worker = await unstable_startWorker({
    config: "wrangler.jsonc",
    bindings: Object.fromEntries(Object.entries({ SETUP_CODE: SETUP, ...(await newKeys()) }).map(([k, value]) => [k, { type: "plain_text" as const, value }])),
    dev: { server: { port: 0 }, inspector: false, persist: dir, watch: false, logLevel: "error" },
  })
  const url = (await worker.url).origin.replace("127.0.0.1", "localhost")
  const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--disable-gpu"] })
  return {
    url, browser,
    async device(kind, more = {}) {
      const context = await browser.newContext({ baseURL: url, locale: "it-IT", ...DEVICES[kind], ...more })
      const page = await context.newPage(), errors: string[] = []
      page.setDefaultTimeout(5000)
      page.on("pageerror", (e) => errors.push(String(e)))
      page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d|ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(m.text()) })
      return { page, context, errors }
    },
    async close() {
      await browser.close()
      await worker.dispose()
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    },
  }
}
