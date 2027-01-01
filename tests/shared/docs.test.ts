import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { expect, test } from "vitest"
import { CAUSES } from "../../shared/trouble.ts"

const read = (f: string) => readFileSync(f, "utf8")
const PAGES = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.md"], { encoding: "utf8" }).split("\n").filter((f) => f && existsSync(f))
/** The anchors GitHub gives to the headings of a page. */
const anchors = (f: string) => [...read(f).matchAll(/^#{1,6} (.+)$/gm)].map((m) => m[1]!.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-"))

test("every link from a page to another file or heading leads somewhere", () => {
  const wrong = PAGES.flatMap((f) => [...read(f).replace(/```[^]*?```/g, "").matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)].map((m) => m[1] ?? m[2]!).filter((to) => !/^(https?|mailto):/.test(to)).filter((to) => {
    const [path, heading] = to.split("#") as [string, string?], file = path ? join(dirname(f), decodeURIComponent(path)) : f
    return !existsSync(file) || (heading && file.endsWith(".md") && !anchors(file).includes(heading))
  }).map((to) => `${f}: ${to}`))
  expect(wrong).toEqual([])
})

test("the website's links into the repository lead somewhere", () => {
  expect(read("site/page.ts")).toContain("#install-it")
  expect(anchors("README.md")).toContain("install-it")
  expect(read("LICENSE")).toMatch(/^MIT License\n\nCopyright \(c\) \d{4} Andrian Leah\n/)
})

test("the README names every key, and says to never write one in the copy", () => {
  for (const [, name] of read(".dev.vars.example").matchAll(/^(\w+)=$/gm)) if (name !== "SETUP_CODE") expect(read("README.md")).toContain(`\`${name}\``)
  expect(read("README.md")).toContain("Never write a key in your copy")
})

test("every cause of a trouble has one row with its pages, and each page named there is in the list of its file", () => {
  const rows = ["trouble", "garden-trouble"].flatMap((f) => {
    const text = read(`docs/research/${f}.md`), keys = [...text.matchAll(/^\| ([\w-]+)(?: \([^)]+\))? \| https:\S+ \|$/gm)].map((m) => m[1]!)
    return [...text.matchAll(/^\| `(\w+)` \|.+\| ([^|]+) \|$/gm)].map((m) => { for (const key of m[2]!.split(", ")) if (!key.includes("sources.tsv")) expect(keys, `${f}: ${m[1]}`).toContain(key); return m[1]! })
  })
  expect(rows.sort()).toEqual([...CAUSES].sort())
})
