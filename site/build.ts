// Makes the website: node site/build.ts [folder]. Both languages, and version.json, which every Potsy reads to know whether it is the newest.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { stripTypeScriptTypes } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { page } from "./page.ts"

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, "..")

export async function build(out: string): Promise<void> {
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string }
  mkdirSync(join(out, "it"), { recursive: true })
  writeFileSync(join(out, "index.html"), page("en", version)); writeFileSync(join(out, "it/index.html"), page("it", version))
  writeFileSync(join(out, "version.json"), `${JSON.stringify({ latest: version })}\n`)
  writeFileSync(join(out, "site.js"), stripTypeScriptTypes(readFileSync(join(here, "client.ts"), "utf8")).replace(/[ \t]+$/gm, ""))
  for (const [from, to] of [["site/site.css", "site.css"], ["site/og.jpg", "og.jpg"], ["src/font/flex.woff2", "flex.woff2"], ["design/icon.svg", "icon.svg"], ["public/icons/180.png", "180.png"]] as const) copyFileSync(join(root, from), join(out, to))
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await build(process.argv[2] ?? join(here, "dist"))
