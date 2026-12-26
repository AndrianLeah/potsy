import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { expect, test } from "vitest"
import { BASE } from "../../shared/care.ts"
import { COMMON, type Common } from "../../shared/common.ts"
import { LANGS } from "../../shared/langs.ts"
import { parse, resolve } from "../../shared/species.ts"

const genera = parse(gunzipSync(readFileSync("catalogue/species.txt.gz")).toString())
const all = Object.entries(COMMON) as [string, Common][]
/** Plant, value, what the source says, its address or "ours: why". */
const sources = readFileSync("catalogue/sources.tsv", "utf8").trimEnd().split("\n").slice(1).map((l) => l.split("\t") as [string, string, string, string])
const NAMES = import.meta.glob<{ default: Record<string, string> }>("../../src/names/*.ts", { eager: true })

test("the common plants are plants of Kew's list, or whole genera of it", () => {
  // Kew calls these two otherwise, but nobody looks for them under those names
  const otherwise: Record<string, string> = { "Dracaena marginata": "Dracaena reflexa", "Raphanus sativus": "Raphanus raphanistrum" }
  expect(all.length).toBeGreaterThan(190)
  for (const [name] of all) {
    if (!name.includes(" ")) { expect(genera.some((g) => g.name === name), name).toBe(true); continue }
    let is = resolve(genera, name)
    if (typeof is === "string") is = resolve(genera, is)
    expect(is, name).toMatchObject({ species: otherwise[name] ?? name })
  }
})

test("only one plant speaks for its whole genus", () => {
  const speak = all.filter(([, c]) => c.all).map(([n]) => n.split(" ")[0])
  expect(speak.filter((g, i) => speak.indexOf(g) !== i)).toEqual([])
  // a name of one word is the genus itself: it needs no mark
  expect(all.filter(([n, c]) => c.all && !n.includes(" ")).map(([n]) => n)).toEqual([])
})

test("every value has its source, and every source its value", () => {
  const written = new Map(sources.map((s) => [`${s[0]} ${s[1]}`, s]))
  expect(written.size, "one line a value").toBe(sources.length)
  for (const [name, c] of all) for (const k of ["kind", "light", "shelter", "feed", "pets", "soft"] as const) {
    const line = written.get(`${name} ${k}`)
    expect(line !== undefined, `${name}, ${k}: ${c[k]}`).toBe(c[k] !== undefined && c[k] !== null)
    if (!line) continue
    written.delete(`${name} ${k}`)
    // about pets nothing is ours: a source says it, or it is unknown
    expect(line[3], name).toMatch(k === "pets" ? /^https:\/\/\S+$/ : /^(https:\/\/\S+|ours: .+)$/)
    expect(line[3]).not.toMatch(/aspca|growli|wikipedia/i)
  }
  expect([...written.keys()]).toEqual([])
})

test("the cold limit follows from what its source says", () => {
  // the pot leaves the roots two zones less protected, 11 degrees; British ratings give a range, and the pot takes its warm end
  const RHS: Record<string, number> = { H1a: 15, H1b: 15, H1c: 10, H2: 5, H3: 1, H4: -5, H5: -10, H6: -15, H7: -20, "killed by frost": 5, "light frost": 0 }
  for (const [name, value, says] of sources) {
    if (value !== "shelter") continue
    const zone = /^zone (\d+)([ab])$/.exec(says), degrees = /^(-?[\d.]+) °C$/.exec(says), at = (COMMON as Record<string, Common>)[name]!.shelter
    const is = zone ? (((Number(zone[1]) - 1) * 10 + (zone[2] === "b" ? 5 : 0) - 60 - 32) * 5) / 9 + 11 : degrees ? Number(degrees[1]) : RHS[says]
    expect(is, `${name}: ${says}`).toBeTypeOf("number")
    expect(at, `${name}: ${says}`).toBe(Math.max(-20, Math.round(is!)) + 0)
  }
})

test("months are months, and types are types", () => {
  for (const [name, c] of all) {
    expect(Object.keys(BASE), name).toContain(c.type)
    if (Array.isArray(c.feed)) for (const m of c.feed) expect(m >= 1 && m <= 12, name).toBe(true)
  }
})

test.each(LANGS)("%s names every plant, each in its own way", (lang) => {
  const names = NAMES[`../../src/names/${lang}.ts`]!.default
  expect(Object.keys(names)).toEqual(Object.keys(COMMON))
  const usual = Object.values(names).map((n) => n.split("|")[0]!.toLowerCase())
  expect(usual.filter((n, i) => usual.indexOf(n) !== i)).toEqual([])
  // the name goes into the plant as it is: the server takes 40 letters
  for (const [plant, n] of Object.entries(names)) for (const one of n.split("|")) expect(one === one.trim() && one !== "" && one.length <= 40, `${plant}: ${one}`).toBe(true)
})
