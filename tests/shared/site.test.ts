// The website as it is published: both languages whole, nothing asked of anyone else, and the number that every Potsy reads.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { gzipSync } from "node:zlib"
import { afterAll, expect, test } from "vitest"
import { version } from "../../package.json"
import { isVersion, SITE } from "../../shared/version.ts"
import { build } from "../../site/build.ts"

const dir = mkdtempSync(join(tmpdir(), "potsy-site-"))
await build(dir)
afterAll(() => rmSync(dir, { recursive: true, force: true }))
const page = { en: readFileSync(join(dir, "index.html"), "utf8"), it: readFileSync(join(dir, "it/index.html"), "utf8") }
const all = Object.entries(page) as ["en" | "it", string][]

test("version.json says the version of this repository, as the app reads it", () => {
  const { latest } = JSON.parse(readFileSync(join(dir, "version.json"), "utf8")) as { latest: string }
  expect(latest).toBe(version)
  expect(isVersion(latest)).toBe(true)
})

test("the app's notice leads to how to update, and to what is new, told in the repository and not on the page", () => {
  for (const [lang, html] of all) {
    expect([lang, html.match(/id="update"/g)?.length]).toEqual([lang, 1])
    const part = html.slice(html.indexOf('id="update"')).split("</section>")[0]!
    // the notice it shows is the one the app gives now, and no other version is named: the page stays as long as it is
    expect([...new Set(part.match(/\d+\.\d+\.\d+/g))]).toEqual([version])
    expect(part).toContain('/blob/main/CHANGELOG.md"')
    expect(part).toContain("Sync fork")
    expect(part).toContain("Update branch")
  }
  // what is ready but not out yet stands above it, without a number
  expect([...readFileSync("CHANGELOG.md", "utf8").matchAll(/^## (.+)$/gm)].map((m) => m[1]!).find((h) => h !== "Not released yet")?.split(" ")[0]).toBe(version)
})

test("each language says what it is, and where the other one is", () => {
  for (const [lang, html] of all) {
    expect(html).toContain(`<html lang="${lang}"`)
    expect(html).toContain(`<link rel="canonical" href="${SITE}${lang === "it" ? "it/" : ""}">`)
    for (const other of ["en", "it"]) expect(html).toContain(`hreflang="${other}" href="${SITE}${other === "it" ? "it/" : ""}"`)
    const about = /<meta name="description" content="([^"]+)"/.exec(html)![1]!
    expect(about.length).toBeGreaterThan(60)
    expect(about.length).toBeLessThan(161)
    expect(html).toContain(`property="og:image" content="${SITE}og.jpg"`)
    expect(html).not.toMatch(/undefined|\[object|NaN/)
  }
  // nothing left in the other language
  const words = (html: string) => new Set([...html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, "").matchAll(/>([^<>]*\p{L}[^<>]*)</gu)].map((m) => m[1]!.trim()).filter((w) => w.split(/\s+/).length > 2))
  const it = words(page.it), same = [...words(page.en)].filter((w) => it.has(w) && !/^(npm run setup|Created by)/.test(w))
  expect(same).toEqual([])
})

test("every button to install makes a fork, and links outside are GitHub's and Cloudflare's only", () => {
  for (const [, html] of all) {
    expect(html.match(/href="https:\/\/github\.com\/andrianleah\/potsy\/fork"/g)!.length).toBeGreaterThanOrEqual(2)
    const hosts = new Set([...html.matchAll(/<a [^>]*href="https?:\/\/([^/"]+)/g)].map((m) => m[1]))
    expect([...hosts].sort()).toEqual(["dash.cloudflare.com", "github.com"])
  }
})

test("nothing is loaded from anywhere else, and nothing it asks for is missing", () => {
  for (const [lang, html] of all) {
    const asked = [...html.matchAll(/<(?:script|link|img)[^>]*?(?:src|href)="([^"]+)"[^>]*>/g)].filter((m) => !/rel="(canonical|alternate)"/.test(m[0])).map((m) => m[1]!)
    expect(asked.length).toBeGreaterThan(3)
    for (const to of asked) { expect(to).not.toMatch(/^(https?:)?\/\//); expect([to, existsSync(join(dir, lang === "it" ? "it" : "", to))]).toEqual([to, true]) }
  }
  for (const [, to] of readFileSync(join(dir, "site.css"), "utf8").matchAll(/url\("?([^")]+)"?\)/g)) expect([to, existsSync(join(dir, to!))]).toEqual([to, true])
})

test("a visit is light: under 60 KB of words and drawings, and under 1 MB with everything", () => {
  const files = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => statSync(join(dir, f)).isFile())
  for (const html of Object.values(page)) expect(gzipSync(html).length).toBeLessThan(60_000)
  const visit = files.filter((f) => !/^it|og\.jpg|512/.test(f)).reduce((sum, f) => sum + statSync(join(dir, f)).size, 0)
  expect(visit).toBeLessThan(1_000_000)
})
