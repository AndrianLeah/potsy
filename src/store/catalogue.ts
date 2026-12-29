// Which plant it is. The common ones are in the app, with their names in this phone's language; almost every other is in files fetched while searching.
import { reactive } from "vue"
import { inLines } from "../../shared/basis.ts"
import { COMMON, type Species } from "../../shared/common.ts"
import { familyIn, type Found, type Genus, isSpecies, parse, plain, rankOf, resolve, starting, twoOf, typeOf, whole } from "../../shared/species.ts"
import { among, enough, exactly as exact, fold, inNames, type Match, type Names } from "../search.ts"
import type { Plant } from "../../shared/types.ts"
import { first as capital } from "../when.ts"
import { freeName, unnamed } from "./home.ts"
import { lang, t } from "../words/index.ts"

export type { Match }

const FILES = import.meta.glob<{ default: Record<Species, string> }>("../names/*.ts")
let usual = {} as Record<Species, string>
/** Ready before anything is drawn, like the sentences. */
export async function loadNames(): Promise<void> { usual = (await FILES[`../names/${lang}.ts`]!()).default }

const { at, first: genera, kin: usualKin } = __SPECIES__, MOST = 8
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
/** The plants people keep apart from the rest of this species, which no photo tells: broccoli, cauliflower and kohlrabi among the cabbages. */
export const apartOf = (species: string): Match[] => (Object.keys(COMMON) as Species[]).filter((s) => s.startsWith(`${species} var. `)).map(ours)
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

/** Which pages speak of each value of a plant, a family or a type. */
export const sources = (): Promise<Map<string, string[]>> => once("sources", inLines)

/** The families, by their name in small letters. */
const families = (): Promise<Map<string, Match>> => once("families", (text) => new Map(text.split("\n").map((line) => { const [name = "", letter = "-"] = line.split("\t"); return [plain(name), { species: name, type: typeOf(letter), wild: "", name }] })))
/** A whole genus or family: what is said of a plant when nobody can tell which of them it is. Fails when the lists cannot be had. */
export async function group(name: string): Promise<Match | undefined> {
  const common = own.get(plain(name))
  if (common) return ours(common)
  if (rankOf(name) === "family") return (await families()).get(plain(name)) ?? (isSpecies(name) ? { species: name, type: null, wild: "", name } : undefined)
  const is = whole(await parts(plain(name)), name)
  return is && { ...is, name: is.species }
}

const KEPT = "families"
/** The family of each other genus this phone has shown, so that the next time it is there at once, also without a network. */
const kin = reactive(JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Record<string, string>)
const genusOf = (species: string): string => plain(species).split(" ")[0]!
export const familyOf = (species: string): string | undefined => (rankOf(species) === "family" ? species : usualKin[genusOf(species)] ?? kin[genusOf(species)])
/** Looks the family up, if this phone does not know it yet. Without a network it stays unsaid until the next time. */
export async function findFamily(species: string): Promise<void> {
  const genus = genusOf(species)
  if (familyOf(species)) return
  const family = await parts(genus).then((list) => familyIn(list, genus), () => undefined)
  if (family) { kin[genus] = family; localStorage.setItem(KEPT, JSON.stringify(kin)) }
}

/** The common plants, at once and without a network. */
export const near = (text: string): Match[] => among(usual, text, MOST)
export const exactly = (text: string): Match | undefined => exact(usual, text)
/** Whether there are more to look for than the common ones. */
export const more = (text: string): boolean => enough(text, 3)
/** All that is found. Fails when the lists cannot be had. */
export async function find(text: string): Promise<Match[]> {
  const words = plain(text).split(" ").filter((w) => w !== "x"), latin = /^[a-z][a-z-]*$/.test(words[0] ?? "")
  const one = latin && words.length === 1 ? words[0]! : ""
  const [names, list, kinds] = await Promise.all([people(), latin && words[0]!.length > 1 ? parts(words[0]!) : [], one ? families() : new Map<string, Match>()])
  // the whole genus for who writes just that, the family for who writes nearly all of it
  const all = one ? whole(list, one) : undefined, groups = [...(all ? [own.has(one) ? ours(own.get(one)!) : { ...all, name: all.species }] : []), ...[...kinds].flatMap(([name, m]) => (name.startsWith(one) && one.length >= name.length - 3 ? [m] : []))]
  // two words may be half written; of a longer text ("Monstera deliciosa variegata") the first two must be a plant's
  const others = await Promise.all((!latin ? [] : words.length > 2 ? [resolve(list, text)] : starting(list, text, MOST)).map((f) => lead(f)))
  const seen = new Set<string>()
  return [...near(text), ...groups, ...names.find(text, MOST), ...others.flatMap((f) => (f ? [withName(f, names)] : []))].filter((m) => !seen.has(m.species) && seen.add(m.species)).slice(0, MOST)
}
/** What a plant is, once it is told that it is this one. Its name is another matter: see `rename`. */
export const become = (m: Match): Pick<Plant, "species" | "type" | "wild"> => ({ species: m.species, type: m.type, wild: m.wild || null })
/** The name of a plant that turned out to be this one: the one a person gave it stays, the one the app gave it, or none at all, does not. */
export async function rename(m: Match, was: Pick<Plant, "name" | "species">, taken: string[]): Promise<string> {
  const { name, species } = was, bare = name.replace(/ \d+$/, "")
  const ours = unnamed(name) || (species !== null && (bare === species || bare === (await named(species).catch(() => undefined))?.name))
  return ours && bare !== m.name ? freeName(m.name, taken) : name
}
/** The plant with this scientific name, today's or an old one. Fails when the lists cannot be had. */
export async function named(species: string): Promise<Match | undefined> {
  const common = own.get(plain(species))
  if (common) return ours(common)
  const is = await lead(species)
  return is && withName(is, await people())
}
/** Whether the plant has values of its own, so that its type is known. */
export const isCommon = (species: string | null): boolean => species !== null && Object.hasOwn(COMMON, species)


/** The usual name of a common plant. */
export const nameOf = (species: string): string => (isCommon(species) ? ours(species as Species).name : species)

/** The type in the middle of a sentence. */
export const typeName = (type: NonNullable<Match["type"]>): string => { const name = t.types[type][0]!; return lang === "de" ? name : name.replace(/^\p{L}/u, (c) => c.toLocaleLowerCase(lang)) }
/** "Felicia amelloides, family Asteraceae", "Genus Hoya", "Family Rosaceae": what a plant is for those who study it, as far as anyone knows. */
export function scientific(species: string, family?: string): string {
  const rank = rankOf(species), is = rank === "species" ? species : t.ranks[rank](species)
  return capital(family && rank !== "family" ? t.pair(is, t.ranks.family(family)) : is)
}
/** "Ocimum basilicum, tender herb"; the scientific name is not said twice. */
export function about(m: Match): string {
  if (rankOf(m.species) !== "species") return m.type ? t.pair(scientific(m.species), typeName(m.type)) : scientific(m.species)
  return fold(m.name) === fold(m.species) ? (m.type ? t.types[m.type][0]! : "") : m.type ? t.pair(m.species, typeName(m.type)) : m.species
}
