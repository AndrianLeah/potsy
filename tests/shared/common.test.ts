import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { expect, test } from "vitest"
import { BASE } from "../../shared/care.ts"
import { COMMON, type Common } from "../../shared/common.ts"
import { JOBS } from "../../shared/jobs.ts"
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
  for (const [name, c] of all) for (const k of ["kind", "light", "shelter", "feed", "food", "often", "pets", "soft"] as const) {
    const line = written.get(`${name} ${k}`)
    expect(line !== undefined, `${name}, ${k}: ${c[k]}`).toBe(c[k] !== undefined && c[k] !== null)
    if (!line) continue
    written.delete(`${name} ${k}`)
    // the limit of the cold and the days between two feeds are worked out from what the source says: below
    if (k !== "shelter" && k !== "often") expect(line[2], `${name}, ${k}`).toBe(k === "soft" ? "lime" : Array.isArray(c[k]) ? c[k].join("-") : String(c[k]))
    // about pets nothing is ours: a source says it, or it is unknown
    expect(line[3], name).toMatch(k === "pets" ? /^https:\/\/\S+$/ : /^(https:\/\/\S+|ours: .+)$/)
    expect(line[3]).not.toMatch(/aspca|growli|wikipedia/i)
  }
  // what there is to do through the year, in the same words
  const span = ([from, to, how]: readonly [number, number, string]) => `${from}-${to} ${how}`
  for (const [name, j] of Object.entries(JOBS)) {
    const lines: [string, string][] = [...(j.repot ? [["repot", String(j.repot)] as [string, string]] : []), ...(j.mix ? [["mix", j.mix.join(" ")] as [string, string]] : []), ...(j.prune ?? []).map((p, i): [string, string] => [i ? `prune${i + 1}` : "prune", span(p)]), ...(j.grow ? [["grow", span(j.grow)] as [string, string]] : []), ...(j.wipe ? [["wipe", ""] as [string, string]] : []), ...(j.gloves ? [["gloves", ""] as [string, string]] : [])]
    for (const [k, says] of lines) {
      const line = written.get(`${name} ${k}`)
      expect(line?.[2], `${name}, ${k}`).toBe(says)
      expect(line![3], name).toMatch(/^(https:\/\/\S+|ours: .+)$/)
      written.delete(`${name} ${k}`)
    }
  }
  expect([...written.keys()]).toEqual([])
})

test("the days between two feeds are the closest to what the source says", () => {
  const STEPS = [7, 14, 30, 60, 90, 365]
  for (const [name, value, says, where] of sources.filter((s) => s[1] === "often")) {
    const [from, to = from] = says.split("-").map(Number), middle = (from! + to!) / 2, far = (step: number) => Math.abs(Math.log(step / middle))
    expect(says, name).toMatch(/^\d+(-\d+)?$/)
    expect((COMMON as Record<string, Common>)[name]!.often, `${name}, ${value}: ${says}, ${where}`).toBe(STEPS.reduce((a, b) => (far(b) < far(a) ? b : a)))
  }
  // only what is fed has a feed, and nothing is given to a plant that takes none
  for (const [name, c] of all) if (c.food || c.often) expect(Array.isArray(c.feed), name).toBe(true)
})

test("no name says that a plant can be eaten", () => {
  const says = /edible|commestibil|comestible|comestíve|essbar|eetba|jadaln|yenilebilir|съедобн|їстівн|食用|식용/i
  const people = gunzipSync(readFileSync("catalogue/names.txt.gz")).toString().split("\n").map((l) => l.split("\t")[3])
  expect([...Object.values(NAMES).flatMap((f) => Object.values(f.default)), ...people].filter((n) => says.test(n!))).toEqual([])
})

test("each of the two Chinese scripts has only its own letters", () => {
  const [simplified, traditional] = readFileSync("catalogue/chinese.txt", "utf8").split("\n").map((l) => new Set(l.split(" ").map((pair) => pair[0])))
  const people = gunzipSync(readFileSync("catalogue/names.txt.gz")).toString().split("\n").map((l) => l.split("\t"))
  for (const [lang, others] of [["zh-Hans", traditional], ["zh-Hant", simplified]] as const) {
    const names = [...Object.values(NAMES[`../../src/names/${lang}.ts`]!.default), ...people.filter((l) => l[0] === lang).map((l) => l[3]!)]
    expect(names.length).toBeGreaterThan(30_000)
    expect(names.filter((n) => [...n].some((c) => others!.has(c))).slice(0, 5), lang).toEqual([])
  }
  const list = people.filter((l) => l[0] === "zh-Hant").map((l) => l[3]).join("|")
  for (const name of ["大葉落地生根", "洋吊鐘", "黃蓉花"]) expect(list).toContain(name)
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
  for (const [name, j] of Object.entries(JOBS)) for (const [from, to] of [...(j.prune ?? []), ...(j.grow ? [j.grow] : [])]) expect([from, to].every((m) => m >= 1 && m <= 12), name).toBe(true)
})

test.each(LANGS)("%s names every plant, each in its own way", (lang) => {
  const names = NAMES[`../../src/names/${lang}.ts`]!.default
  expect(Object.keys(names)).toEqual(Object.keys(COMMON))
  const usual = Object.values(names).map((n) => n.split("|")[0]!.toLowerCase())
  expect(usual.filter((n, i) => usual.indexOf(n) !== i)).toEqual([])
  // the name goes into the plant as it is: the server takes 40 letters
  for (const [plant, n] of Object.entries(names)) for (const one of n.split("|")) expect(one === one.trim() && one !== "" && one.length <= 40, `${plant}: ${one}`).toBe(true)
})
