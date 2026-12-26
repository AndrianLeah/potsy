// How a name is looked for, in any language: people write without accents, with capitals, with half a word.
import { COMMON, type Common, type Species } from "../shared/common.ts"
import { called, type Found } from "../shared/species.ts"

/** A plant of the list, with the name to show for it. */
export interface Match extends Found { name: string }

/** Ukrainian writes it inside words, with any of these signs or with none. */
const APOSTROPHE = /(?<=\p{Script=Cyrillic})['’ʼʻ`](?=\p{Script=Cyrillic})/gu
const LETTERS: Record<string, string> = { ß: "ss", ł: "l", ı: "i", œ: "oe", æ: "ae", ø: "o", đ: "d" }
/** The same for all the ways a word is written. Lines, tabs and "|" stay where they are. */
export const fold = (text: string): string => text.normalize("NFKC").replace(APOSTROPHE, "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
  .replace(/[ßłıœæøđ]/g, (c) => LETTERS[c]!).replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/(?:[^\p{L}\p{N}\n\t|]|[ʼʻ])+/gu, " ")
/** Languages that put no space between words. */
const SOLID = /[\p{Script=Han}\p{Script=Katakana}ー]/u
/** One Chinese sign may already be a word, and so may two of kana or one Korean syllable (two or three signs, taken apart); of the others it takes some letters. */
export const enough = (text: string, letters: number): boolean => { const s = fold(text).trim(); return s.length >= letters || /\p{Script=Han}/u.test(s) || (s.length > 1 && /[\p{Script=Katakana}\p{Script=Hangul}]/u.test(s)) }

/** How well a name answers to what was written, 0 best. Both folded. */
function rank(name: string, text: string): number {
  if (name === text) return 0
  if (name.startsWith(text)) return 1
  if (` ${name}`.includes(` ${text}`) || (SOLID.test(text) && name.includes(text))) return 2
  const words = name.split(" ")
  return text.includes(" ") && text.split(" ").every((w) => words.some((n) => n.startsWith(w))) ? 3 : 9
}
/** The best of a plant's names, all folded: the usual one counts more than the others, the scientific one least. */
function best(names: string[], latin: string, text: string): { rank: number; name: number } | undefined {
  let is = { rank: 9, name: 0 }
  names.forEach((n, i) => { const r = rank(n.trim(), text) + (i ? 0.3 : 0); if (r < is.rank) is = { rank: r, name: i } })
  const r = rank(latin.trim(), text) + 0.6
  if (r < is.rank) is = { rank: r, name: 0 }
  return is.rank < 9 ? is : undefined
}
const inOrder = <T extends { rank: number }>(all: T[], most: number): T[] => all.sort((a, b) => a.rank - b.rank).slice(0, most)

const folded = new WeakMap<object, { species: Species; names: string[]; latin: string }[]>()
/** The common plants, folded once for each language. */
function common(names: Record<Species, string>) {
  let all = folded.get(names)
  if (!all) folded.set(names, all = (Object.entries(names) as [Species, string][]).map(([species, n]) => ({ species, names: fold(n).split("|"), latin: fold(species) })))
  return all
}
const match = (names: Record<Species, string>, species: Species, name = 0): Match => ({ species, type: (COMMON[species] as Common).type, wild: "", name: names[species].split("|")[name]! })

/** The common plants whose name begins like this, or has a word that does. */
export function among(names: Record<Species, string>, written: string, most = 8): Match[] {
  const text = fold(written).trim()
  if (!enough(text, 2)) return []
  return inOrder(common(names).flatMap((p) => { const is = best(p.names, p.latin, text); return is ? [{ ...is, species: p.species }] : [] }), most).map((p) => match(names, p.species, p.name))
}
/** The common plant that has just this name. */
export function exactly(names: Record<Species, string>, written: string): Match | undefined {
  const text = fold(written).trim(), all = common(names)
  const is = text && (all.find((p) => p.names[0] === text) ?? all.find((p) => p.names.includes(text) || p.latin === text))
  return is ? match(names, is.species, Math.max(0, is.names.indexOf(text))) : undefined
}

export interface Names { find: (written: string, most: number) => Match[]; nameOf: (species: string) => string | undefined }
/** The names people use for all other plants: one language of catalogue/names.txt.gz. */
export function inNames(text: string): Names {
  const lines = text.split("\n"), flat = fold(text).split("\n")
  let at: Map<string, number> | undefined
  return {
    find(written, most) {
      const text = fold(written).trim(), words = text.split(" ")
      return inOrder(flat.flatMap((line, i) => {
        if (!words.every((w) => line.includes(w))) return []
        const [latin = "", , names = ""] = line.split("\t"), is = best(names.split("|"), latin, text)
        return is ? [{ ...is, i }] : []
      }), most).map(({ i, name }) => { const { names, ...found } = called(lines[i]!); return { ...found, name: names[name]! } })
    },
    nameOf(species) {
      at ??= new Map(flat.map((line, i) => [line.slice(0, line.indexOf("\t")).trim(), i]))
      const i = at.get(fold(species).trim())
      return i === undefined ? undefined : called(lines[i]!).names[0]
    },
  }
}
