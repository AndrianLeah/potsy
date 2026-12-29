// Cuts Kew's list into the files the app fetches, between two genera. The app finds the right one by its first genus.
import { plain, typical } from "../shared/species.ts"
import { TYPES } from "../shared/types.ts"

export interface Part { first: string; text: string }
const SIZE = 90_000

export function cut(list: string): Part[] {
  const parts: { first: string; lines: string[]; size: number }[] = []
  for (const line of list.split("\n")) {
    if (!line) continue
    let last = parts.at(-1)
    if (!last || last.size + line.length > SIZE) parts.push(last = { first: plain(line.slice(0, line.indexOf("\t"))), lines: [], size: 0 })
    last.lines.push(line); last.size += line.length + 1
  }
  return parts.map((p) => ({ first: p.first, text: p.lines.join("\n") }))
}

/** The families, "Family, letter of its type", with a tab between them; "-" where its plants are too different to say one. */
export function families(list: string): string {
  const by = new Map<string, string[]>()
  for (const line of list.split("\n")) { const family = line.split("\t")[4]; if (family) (by.get(family) ?? by.set(family, []).get(family)!).push(line) }
  return [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([family, lines]) => { const type = typical(lines); return `${family}\t${type ? String.fromCharCode(97 + TYPES.indexOf(type)) : "-"}` }).join("\n")
}

/** The family of the genus of each of these plants, for the app to carry: it says it without a network. */
export function familyOfEach(list: string, plants: readonly string[]): Record<string, string> {
  const wanted = new Set(plants.map((p) => plain(p).split(" ")[0]!)), out: Record<string, string> = {}
  for (const line of list.split("\n")) { const genus = plain(line.slice(0, line.indexOf("\t"))); if (wanted.has(genus)) { const family = line.split("\t")[4]; if (family) out[genus] = family } }
  const missing = [...wanted].filter((g) => !out[g])
  if (missing.length) throw new Error(`no family in Kew's list for ${missing.join(", ")}`)
  return out
}

/** The names people use, a file for each language: "Genus epithet, code, name|name", with a tab between them. */
export function words(list: string): Map<string, string> {
  const out = new Map<string, string[]>()
  for (const line of list.split("\n")) {
    const at = line.indexOf("\t"), lang = line.slice(0, at)
    if (at > 0) (out.get(lang) ?? out.set(lang, []).get(lang)!).push(line.slice(at + 1))
  }
  return new Map([...out].map(([lang, lines]) => [lang, lines.join("\n")]))
}
