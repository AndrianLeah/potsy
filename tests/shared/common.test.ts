import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { expect, test } from "vitest"
import { degrees, join, step, trusted } from "../../catalogue/join.ts"
import { BASE } from "../../shared/care.ts"
import { COMMON, type Common, FAMILIES, KINDRED } from "../../shared/common.ts"
import { JOBS } from "../../shared/jobs.ts"
import { LANGS } from "../../shared/langs.ts"
import { parse, plain, resolve, twoOf } from "../../shared/species.ts"

const genera = parse(gunzipSync(readFileSync("catalogue/species.txt.gz")).toString()), byName = new Map(genera.map((g) => [plain(g.name), g]))
/** Looked up in its own genus only: through all of them, for each plant, it takes seconds on a busy computer. */
const known = (name: string) => { const genus = byName.get(twoOf(name)?.[0] ?? ""); return genus && resolve([genus], name) }
const all = Object.entries(COMMON) as [string, Common][]
/** Plant, value, what the source says, its address or "ours: why", the day it was read. A value may have several. */
const sources = readFileSync("catalogue/sources.tsv", "utf8").trimEnd().split("\n").slice(1).map((l) => l.split("\t") as [string, string, string, string, string])
const NAMES = import.meta.glob<{ default: Record<string, string> }>("../../src/names/*.ts", { eager: true })

test("the common plants are plants of Kew's list, or whole genera of it", () => {
  // Kew calls these two otherwise, but nobody looks for them under those names
  const otherwise: Record<string, string> = { "Dracaena marginata": "Dracaena reflexa", "Raphanus sativus": "Raphanus raphanistrum" }
  expect(all.length).toBeGreaterThan(260)
  for (const [name] of all) {
    if (!name.includes(" ")) { expect(genera.some((g) => g.name === name), name).toBe(true); continue }
    let is = known(name)
    if (typeof is === "string") is = known(is)
    // of a variety Kew has the species, and so have we: a photo tells no more than that
    const species = name.split(" var. ")[0]!
    expect(is, name).toMatchObject({ species: otherwise[name] ?? species }); expect(Object.hasOwn(COMMON, species), name).toBe(true)
  }
})

test("only one plant speaks for its whole genus", () => {
  const speak = all.filter(([, c]) => c.all).map(([n]) => n.split(" ")[0])
  expect(speak.filter((g, i) => speak.indexOf(g) !== i)).toEqual([])
  // a name of one word is the genus itself: it needs no mark
  expect(all.filter(([n, c]) => c.all && !n.includes(" ")).map(([n]) => n)).toEqual([])
})

test("every line names one source we trust, and the day it was read", () => {
  const seen = new Set<string>()
  for (const [plant, value, says, source, read, ...more] of sources) {
    const line = `${plant}, ${value}: ${source}`
    expect(more, line).toEqual([])
    // about pets nothing is ours: a source says it, or it is unknown
    expect(trusted(source) || (value !== "pets" && /^ours: \S.+$/.test(source)), line).toBe(true)
    expect(source, line).not.toMatch(/aspca|growli|wikipedia/i)
    expect(read, line).toMatch(/^202\d-[01]\d-[0-3]\d$/)
    expect(seen.has(line), `twice the same: ${line}`).toBe(false)
    seen.add(line)
    expect(says === "" && value !== "wipe" && value !== "gloves", line).toBe(false)
  }
})

test("every value follows from its sources, and says so where they do not agree", () => {
  const written = new Map<string, string[]>()
  for (const [plant, value, says] of sources) { const key = `${plant} ${value}`; written.set(key, [...(written.get(key) ?? []), says]) }
  // what holds for a family or a type is written like the rest
  for (const [name, c] of [...all, ...Object.entries<Partial<Common>>({ ...FAMILIES, ...KINDRED })]) for (const k of ["kind", "light", "shelter", "feed", "food", "often", "pets", "lime", "salt", "fluor"] as const) {
    const says = written.get(`${name} ${k}`), is = says && join(k, says), at = `${name}, ${k}: ${c[k]}, from ${says?.join(" and ") ?? "nobody"}`
    expect(c.apart?.includes(k) ?? false, `${at}: do they agree?`).toBe(is?.apart ?? false)
    written.delete(`${name} ${k}`)
    // that a plant bears something counts against what its family or its type says
    if (k === "lime" || k === "salt" || k === "fluor") { expect(c[k], at).toBe(is ? is.is === "minds" : undefined); continue }
    expect(is !== undefined, at).toBe(c[k] !== undefined && c[k] !== null)
    if (is) expect(k === "shelter" ? degrees(is.is) : k === "often" ? step(is.is) : is.is, at).toBe(k === "shelter" || k === "often" ? c[k] : Array.isArray(c[k]) ? c[k].join("-") : String(c[k]))
  }
  // what there is to do through the year, in the same words
  const span = ([from, to, how]: readonly [number, number, string]) => `${from}-${to} ${how}`
  for (const [name, j] of Object.entries(JOBS)) {
    const lines: [string, string][] = [...(j.repot ? [["repot", String(j.repot)] as [string, string]] : []), ...(j.mix ? [["mix", j.mix.join(" ")] as [string, string]] : []), ...(j.prune ?? []).map((p, i): [string, string] => [i ? `prune${i + 1}` : "prune", span(p)]), ...(j.grow ? [["grow", span(j.grow)] as [string, string]] : []), ...(j.wipe ? [["wipe", ""] as [string, string]] : []), ...(j.gloves ? [["gloves", ""] as [string, string]] : [])]
    for (const [k, says] of lines) {
      expect(join(k, written.get(`${name} ${k}`) ?? []), `${name}, ${k}`).toMatchObject({ is: says })
      written.delete(`${name} ${k}`)
    }
  }
  expect([...written.keys()]).toEqual([])
})

test("no plant is left out in a hard frost on the word of an American zone alone", () => {
  // of the plants that had nothing else, the British rating asked for shelter sooner for 30 out of 75
  const alone = all.filter(([name, c]) => {
    const says = sources.filter(([plant, value]) => plant === name && value === "shelter").map(([, , s]) => s)
    return says.length > 0 && c.shelter! < -5 && says.every((s) => s.startsWith("zone "))
  })
  expect(alone.map(([name]) => name)).toEqual([])
})

test("only what is fed has a feed, and nothing is given to a plant that takes none", () => {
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
