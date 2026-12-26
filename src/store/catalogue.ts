// Which plant it is. The common ones are in the app, with their names in this phone's language; almost every other is in files fetched while searching.
import { COMMON, type Species } from "../../shared/common.ts"
import { type Found, type Genus, parse, plain, resolve, starting, twoOf } from "../../shared/species.ts"
import { among, enough, exactly as exact, fold, inNames, type Match, type Names } from "../search.ts"
import { freeName, unnamed } from "./home.ts"
import { lang, t } from "../words/index.ts"

export type { Match }

const FILES = import.meta.glob<{ default: Record<Species, string> }>("../names/*.ts")
let usual = {} as Record<Species, string>
/** Ready before anything is drawn, like the sentences. */
export async function loadNames(): Promise<void> { usual = (await FILES[`../names/${lang}.ts`]!()).default }

const { at, first: genera } = __SPECIES__, MOST = 8
async function file(name: string): Promise<string> {
  const ask = async (how: RequestInit = {}) => {
    const r = await fetch(`${at}/${name}.txt`, how).catch(() => { throw new Error("offline") })
    return r.ok && !r.headers.get("content-type")?.startsWith("text/html") ? r : null
  }
  // just after a new version an old machine may answer, with the app's page: the phone would keep that for a year, so it is asked again past what is kept.
  // The page a second time is a server newer than this app, which no longer has these files
  const r = (await ask()) ?? (await ask({ cache: "reload" }))
  if (!r) throw new Error("other")
  return r.text()
}
const kept = new Map<string, Promise<unknown>>()
/** Each file is fetched once; what failed is asked again the next time. */
function once<T>(name: string, read: (text: string) => T): Promise<T> {
  let is = kept.get(name) as Promise<T> | undefined
  if (!is) { is = file(name).then(read); kept.set(name, is); is.catch(() => kept.delete(name)) }
  return is
}
const people = (): Promise<Names> => once(`names-${lang}`, inNames)
/** The parts of Kew's list where a genus may begin like this. */
async function parts(genus: string): Promise<Genus[]> {
  let from = 0, to = genera.length
  while (to - from > 1) { const mid = (from + to) >> 1; if (genera[mid]! <= genus) from = mid; else to = mid }
  const wanted = [from]
  while (genera[wanted.at(-1)! + 1]?.startsWith(genus)) wanted.push(wanted.at(-1)! + 1)
  return (await Promise.all(wanted.map((n) => once(String(n), parse)))).flat()
}

const own = new Map(Object.keys(COMMON).map((s) => [plain(s), s as Species]))
/** A common plant as it is shown. */
const ours = (species: Species): Match => ({ species, type: COMMON[species].type, wild: "", name: usual[species].split("|")[0]! })
/** With the name people use for it, else that of its genus where one is enough ("Rose"), else the scientific one. */
function withName(found: Found, names?: Names): Match {
  const common = own.get(plain(found.species)), genus = own.get(plain(found.species.split(" ")[0]!))
  return common ? ours(common) : { ...found, name: names?.nameOf(found.species) ?? (genus ? ours(genus).name : found.species) }
}
/** An old name may lead to another genus, and there perhaps to another again. */
async function lead(is: Found | string | undefined, turns = 3): Promise<Found | undefined> {
  if (typeof is !== "string") return is
  const words = twoOf(is)
  return words && turns ? lead(resolve(await parts(words[0]), is), turns - 1) : undefined
}

/** The common plants, at once and without a network. */
export const near = (text: string): Match[] => among(usual, text, MOST)
export const exactly = (text: string): Match | undefined => exact(usual, text)
/** Whether there are more to look for than the common ones. */
export const more = (text: string): boolean => enough(text, 3)
/** All that is found. Fails when the lists cannot be had. */
export async function find(text: string): Promise<Match[]> {
  const words = plain(text).split(" ").filter((w) => w !== "x"), latin = /^[a-z][a-z-]*$/.test(words[0] ?? "")
  const [names, list] = await Promise.all([people(), latin && words[0]!.length > 1 ? parts(words[0]!) : []])
  // two words may be half written; of a longer text ("Monstera deliciosa variegata") the first two must be a plant's
  const others = await Promise.all((!latin ? [] : words.length > 2 ? [resolve(list, text)] : starting(list, text, MOST)).map((f) => lead(f)))
  const seen = new Set<string>()
  return [...near(text), ...names.find(text, MOST), ...others.flatMap((f) => (f ? [withName(f, names)] : []))].filter((m) => !seen.has(m.species) && seen.add(m.species)).slice(0, MOST)
}
/** What changes in a plant when it is told that it is this one: its name too, if nobody gave it one. */
export const become = (m: Match, name: string, taken: string[]) => ({ species: m.species, type: m.type, wild: m.wild || null, ...(unnamed(name) && { name: freeName(m.name, taken) }) })
/** The plant with this scientific name, today's or an old one. Fails when the lists cannot be had. */
export async function named(species: string): Promise<Match | undefined> {
  const common = own.get(plain(species))
  if (common) return ours(common)
  const is = await lead(species)
  return is && withName(is, await people())
}
/** Whether the plant has values of its own, so that its type is known. */
export const isCommon = (species: string | null): boolean => species !== null && Object.hasOwn(COMMON, species)

/** Whether what was written, which leads to the common plant `m`, may as well mean the whole genus of `species`: "Hoya" for a Hoya kerrii, not "Patata" for a tomato. */
export function isGeneral(written: string, m: Match, species: string): boolean {
  const genus = species.split(" ")[0]!, of = (s: string) => s.split(" ")[0] === genus, text = fold(written).trim()
  if (isCommon(species) || !of(m.species)) return false
  return text === fold(genus) || (text !== fold(m.species) && Object.keys(COMMON).filter(of).length === 1)
}

/** The usual name of a common plant. */
export const nameOf = (species: string): string => (isCommon(species) ? ours(species as Species).name : species)

/** The type in the middle of a sentence. */
export const typeName = (type: NonNullable<Match["type"]>): string => { const name = t.types[type][0]!; return lang === "de" ? name : name.replace(/^\p{L}/u, (c) => c.toLocaleLowerCase(lang)) }
/** "Ocimum basilicum, tender herb"; the scientific name is not said twice. */
export function about(m: Match): string {
  return fold(m.name) === fold(m.species) ? (m.type ? t.types[m.type][0]! : "") : m.type ? t.pair(m.species, typeName(m.type)) : m.species
}
