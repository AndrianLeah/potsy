import { globSync, readFileSync } from "node:fs"
import { expect, test } from "vitest"

/** Every rule of every style sheet: where it is, what it sets and to what. The list of values itself is left out. */
const RULES = globSync("src/**/*.{vue,css}").flatMap((path) => {
  const file = path.replaceAll("\\", "/"), text = readFileSync(path, "utf8")
  const css = (file.endsWith(".css") ? text.replace(/:root \{[^}]*\}/g, "") : text.match(/<style scoped>([^]*)<\/style>/)?.[1] ?? "").replace(/\/\*[^]*?\*\//g, "")
  return [...css.matchAll(/(?<=[{;]\s*)([a-z-]+):\s*([^;{}]+)/g)].map((m) => ({ file, name: m[1]!, value: m[2]!.trim() }))
})
const wrong = (names: RegExp, bad: (value: string, file: string) => boolean) => RULES.filter((r) => names.test(r.name) && bad(r.value, r.file)).map((r) => `${r.file}: ${r.name}: ${r.value}`)
/** What is left once the values with a name are taken out. */
const bare = (value: string) => value.replace(/var\(--[\w-]+\)|env\([\w-]+\)/g, "")
/** Drawings have the proportions of what they draw. */
const DRAWINGS = ["src/parts/Icon.vue", "src/parts/Mark.vue", "src/parts/Pot.vue"]

test("the styles are read", () => {
  expect(RULES.length).toBeGreaterThan(400)
  expect(RULES).toContainEqual({ file: "src/parts/Button.vue", name: "border-radius", value: "var(--corner)" })
})

test("every distance is one of the five of the design system", () => {
  expect(wrong(/^(margin|padding|gap|row-gap|column-gap)/, (v) => /\d(px|r?em|d?v[hw]|%)/.test(bare(v)))).toEqual([])
})

test("every size is a multiple of four, or a line", () => {
  expect(wrong(/^(min-|max-)?(width|height)$/, (v, file) => !DRAWINGS.includes(file) && [...bare(v).matchAll(/([\d.]+)px/g)].some(([, n]) => Number(n) !== 1 && Number(n) % 4 !== 0))).toEqual([])
})

test("there is one corner, and text only in the styles that have a name", () => {
  expect(wrong(/^border-radius$/, (v) => !/^(0|50%| )*$/.test(bare(v)))).toEqual([])
  expect(wrong(/^(font|font-size|line-height)$/, (v) => v !== "inherit" && !/^var\(--\w+\)$/.test(v))).toEqual([])
})
