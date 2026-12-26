// Cuts Kew's list into the files the app fetches, between two genera. The app finds the right one by its first genus.
import { plain } from "../shared/species.ts"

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

/** The names people use, a file for each language: "Genus epithet, code, name|name", with a tab between them. */
export function words(list: string): Map<string, string> {
  const out = new Map<string, string[]>()
  for (const line of list.split("\n")) {
    const at = line.indexOf("\t"), lang = line.slice(0, at)
    if (at > 0) (out.get(lang) ?? out.set(lang, []).get(lang)!).push(line.slice(at + 1))
  }
  return new Map([...out].map(([lang, lines]) => [lang, lines.join("\n")]))
}
