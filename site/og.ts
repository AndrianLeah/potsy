// Draws og.jpg, the picture that a shared link shows, from the opening of the page itself: node site/og.ts
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { extname, join } from "node:path"
import { chromium } from "playwright-core"
import { build } from "./build.ts"
import { WORDS } from "./words.ts"

const dir = mkdtempSync(join(tmpdir(), "potsy-og-")), KIND: Record<string, string> = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2" }
await build(dir)
const server = createServer((q, a) => { const path = q.url === "/" ? "/index.html" : q.url!; try { const body = readFileSync(join(dir, path)); a.writeHead(200, { "content-type": KIND[extname(path)] ?? "text/plain" }).end(body) } catch { a.writeHead(404).end() } })
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
const browser = await chromium.launch({ channel: "chrome" }), page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)
await page.addStyleTag({ content: ".menu, .lang, nav .button, .hero .button, .hint { display: none !important } .hero .grave { translate: 0 44px } .hero .words { top: 88px !important; left: 0 !important } .hero .words p { font-size: 26px }" })
await page.locator(".hero .basil .stone").click(); await page.waitForTimeout(2600)
await page.evaluate((line) => { document.querySelector("[data-line]")!.textContent = line }, WORDS.en.last.text)
await page.screenshot({ path: new URL("og.jpg", import.meta.url).pathname.replace(/^\/(\w:)/, "$1"), type: "jpeg", quality: 86 })
await browser.close(); server.close(); rmSync(dir, { recursive: true, force: true })
