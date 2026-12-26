// Kew's list, as catalogue/make.py writes it: one line a genus, "Genus, usual code, epithets, old names", with a tab between them.
import { type Plant, TYPES } from "./types.ts"

/** What the list says of a species: its type, and where it grows: a letter for the climate ("a": an annual of warm summers) and, for wild European plants, how wet, light and warm, from 0 to 9. */
export interface Found { species: string; type: Plant["type"]; wild: string }
export interface Genus { name: string; line: string }

/** Whether it can be the name of a plant: "Hoya kerrii", "Citrus × limon", or a whole genus. */
export const isSpecies = (v: unknown): v is string => typeof v === "string" && v.length <= 80 && /^(× ?)?\p{Lu}[\p{Ll}-]+( (× ?)?\p{Ll}[\p{Ll}\d.-]*)?$/u.test(v)
export const isWild = (v: unknown): v is string => typeof v === "string" && /^(?=.)[wdmstcxa]?(\d{3})?$/.test(v)

/** Small letters, no accents, no sign of a hybrid, one space. */
export const plain = (s: string): string => s.replaceAll("×", " ").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim()
export const parse = (text: string): Genus[] => text.split("\n").filter(Boolean).map((line) => ({ name: line.slice(0, line.indexOf("\t")), line }))

const found = (genus: string, epithet: string, code: string): Found => ({ species: `${genus} ${epithet.replace("×", "× ")}`, type: TYPES[code.charCodeAt(0) - 97] ?? null, wild: code.slice(1).replace("-", "") })
/** A line of the names people use: "Genus epithet, code, name|name", with a tab between them. */
export function called(line: string): Found & { names: string[] } {
  const [latin = "", code = "", names = ""] = line.split("\t"), at = latin.indexOf(" ")
  return { ...found(latin.slice(0, at), latin.slice(at + 1), code), names: names.split("|") }
}

function open({ name, line }: Genus) {
  const [, usual = "--", own = "", old = ""] = line.split("\t")
  const of = (entry: string): Found => { const [epithet, code = usual] = entry.replace("*", "").split(":") as [string, string?]; return found(name, epithet, code) }
  return { own: own ? own.split(" ") : [], old: old ? old.split(",") : [], of }
}
const epithetOf = (entry: string): string => plain(entry.replace("*", "").split(":")[0]!)
/** Where an old name leads: a plant of the same genus, or the name of one of another, to be looked up there. */
function follow(g: ReturnType<typeof open>, old: string): Found | string | undefined {
  const to = old.slice(old.indexOf(">") + 1)
  if (to.includes(" ")) return to
  const is = g.own.find((e) => epithetOf(e) === plain(to))
  return is && g.of(is)
}
/** "Citrus x limon var. nana" is about citrus and limon. */
export function twoOf(name: string): [string, string] | undefined { const [genus, epithet] = plain(name).split(" ").filter((w) => w !== "x"); return genus && epithet ? [genus, epithet] : undefined }

/** The plant with this name. An old name may lead to another genus: then its new name, to be looked up again. */
export function resolve(genera: readonly Genus[], name: string): Found | string | undefined {
  const words = twoOf(name), genus = words && genera.find((g) => plain(g.name) === words[0])
  if (!genus) return
  const g = open(genus), is = g.own.find((e) => epithetOf(e) === words[1])
  if (is) return g.of(is)
  const old = g.old.find((o) => o.startsWith(`${words[1]}>`))
  return old && follow(g, old)
}

/** The plants whose scientific name starts like this, the well-known first. */
export function starting(genera: readonly Genus[], text: string, most: number): (Found | string)[] {
  const [first = "", second = ""] = plain(text).split(" ").filter((w) => w !== "x"), known: (Found | string)[] = [], others: (Found | string)[] = []
  if (!first) return []
  // the genus written in full comes before those that only begin like it
  const some = genera.filter((g) => plain(g.name).startsWith(first)).sort((a, b) => Number(plain(b.name) === first) - Number(plain(a.name) === first))
  for (const genus of some) {
    const g = open(genus)
    for (const e of g.own) if (epithetOf(e).startsWith(second)) (e.startsWith("*") ? known : others).push(g.of(e))
    // old names only for who writes them on purpose: there are more of them than of plants
    if (second) for (const o of g.old) if (o.startsWith(second)) { const to = follow(g, o); if (to) others.push(to) }
    if (known.length >= most) break
  }
  const seen = new Set<string>()
  return [...known, ...others].filter((f) => { const s = typeof f === "string" ? f : f.species; return !seen.has(s) && seen.add(s) }).slice(0, most)
}
