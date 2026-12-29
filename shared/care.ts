// What a plant needs before it has taught us anything: from the plant itself, else from its genus, else from its type and from where it grows wild.
import { COMMON, type Common, FAMILIES, type Food, KINDRED, type Light, type Often, type Species } from "./common.ts"
import { dayNumber, isoDay } from "./day.ts"
import { kinOf } from "./kin.ts"
import type { Level } from "./predict.ts"
import type { Plant } from "./types.ts"

type Type = NonNullable<Plant["type"]>
/** How long to wait before asking: "thirsty" suffers when dry, "dry" rots when wet. */
export type Kind = "thirsty" | "normal" | "dry"
interface Base { /** Days between two waterings in a medium pot, in the season it grows. */ days: number; /** Where those days were counted: in a room, or on a balcony in summer. */ from: "in" | "out"; kind: Kind; /** Below these degrees it comes inside, or is covered. */ shelter: number }

/** Each value with its source, or marked as ours, in docs/research/drying.md. */
export const BASE: Record<Type, Base> = {
  succulent: { days: 17, from: "in", kind: "dry", shelter: 7 },
  tropical: { days: 7, from: "in", kind: "normal", shelter: 10 },
  climber: { days: 7, from: "in", kind: "normal", shelter: 10 },
  palm: { days: 7, from: "in", kind: "normal", shelter: 10 },
  fern: { days: 3, from: "in", kind: "thirsty", shelter: 10 },
  orchid: { days: 7, from: "in", kind: "normal", shelter: 13 },
  flowers: { days: 2, from: "out", kind: "normal", shelter: 5 },
  bulb: { days: 7, from: "in", kind: "normal", shelter: 10 },
  herb: { days: 2, from: "out", kind: "thirsty", shelter: 10 },
  mediterranean: { days: 5, from: "out", kind: "dry", shelter: -5 },
  shrub: { days: 2, from: "out", kind: "thirsty", shelter: 5 },
  tree: { days: 4, from: "out", kind: "normal", shelter: 5 },
  leafveg: { days: 1, from: "out", kind: "thirsty", shelter: 0 },
  fruitveg: { days: 1, from: "out", kind: "thirsty", shelter: 5 },
  rootveg: { days: 2, from: "out", kind: "normal", shelter: 2 },
}

/** French degrees from which on the water leaves lime, and plants that mind it suffer. */
export const LIMY = 15
export interface Care {
  /** The common plant that speaks for this one: itself, or the one of its genus. */
  who?: Species
  /** Where the values come from; with the genus, its name. */
  level: Level
  genus?: string
  /** The family it starts from, where nobody wrote of its genus. */
  family?: string
  type: Type | null
  kind: Kind
  /** Days between two waterings in a medium pot, counted in a room or on a balcony in summer. */
  days: number
  from: "in" | "out"
  shelter: number
  light: Light | null
  feed: Common["feed"]
  food: Food
  often: Often
  /** null: nobody we trust has written it. */
  pets: Common["pets"]
  /** It minds lime in the water, the salts that stay in the soil, or fluoride. */
  lime: boolean
  salt: boolean
  fluor: boolean
}

/** A plant of which nobody said what it is: a middle value, and out of the frost. */
const UNKNOWN: Base = { days: 7, from: "in", kind: "normal", shelter: 2 }
/** How much longer the same pot may take when the plant wants to dry out, or less when it does not bear it: ours. */
const WAIT: Record<Kind, number> = { thirsty: 0.7, normal: 1, dry: 1.6 }
/** Where it grows wild, by Kew: below these degrees the pot comes inside. Ours. Annuals of warm summers ("a") are not here: they bear what their type does. */
const CLIMATE: Record<string, number> = { w: 10, d: 10, m: 8, s: 5, x: 5, t: -5, c: -10 }
/** The usual of each type: the most frequent light among its common plants, and the months of feeding when more than a third of those agree of which somebody wrote them. */
const LIGHT: Record<Type, Light> = {
  succulent: "sun", tropical: "bright", climber: "bright", palm: "bright", fern: "bright", orchid: "bright", flowers: "sun", bulb: "sun", herb: "sun", mediterranean: "sun", shrub: "sun", tree: "sun", leafveg: "sun", fruitveg: "sun", rootveg: "sun",
}
const FEED: Partial<Record<Type, Common["feed"]>> = { succulent: [3, 9], tropical: [3, 8], palm: [3, 8], fern: [4, 9], orchid: [3, 10], bulb: [3, 5], herb: "little", mediterranean: [5, 6], tree: [3, 10], leafveg: [6, 8], fruitveg: [6, 9] }

/** With what, and every how many days, where a plant has no values of its own: ours, from most of its common ones, and the rarer of two. */
const FOOD: Record<Type, [Food, Often]> = {
  succulent: ["cactus", 30], tropical: ["green", 30], climber: ["green", 30], palm: ["green", 30], fern: ["green", 30], orchid: ["orchid", 14], flowers: ["bloom", 14], bulb: ["grains", 365], herb: ["green", 30],
  mediterranean: ["grains", 365], shrub: ["grains", 365], tree: ["grains", 365], leafveg: ["green", 14], fruitveg: ["bloom", 14], rootveg: ["grains", 365],
}

/** What a genus says of its other plants: the one that speaks for all, and whether any of them is toxic. */
const GENERA = new Map<string, { all?: Common; who?: Species; toxic?: true }>()
for (const [name, c] of Object.entries(COMMON) as [string, Common][]) {
  const genus = name.split(" ")[0]!, g = GENERA.get(genus) ?? {}
  if (c.all || genus === name) { g.all = c; g.who = name as Species }
  if (c.pets === "toxic") g.toxic = true
  GENERA.set(genus, g)
}

/** Wild European plants: how wet and light the places are where they grow, from 0 to 9. */
function measured(wild: string | null): { kind?: Kind; light?: Light } {
  const [, wet, light] = /(\d)(\d)\d$/.exec(wild ?? "")?.map(Number) ?? []
  if (wet === undefined || light === undefined) return {}
  const kind = wet >= 6 ? "thirsty" : wet <= 2 ? "dry" : undefined
  return { ...(kind && { kind }), light: light >= 7 ? "sun" : light >= 5 ? "part" : "half" }
}

/** Who speaks for a plant: itself, the one of its genus, its family. */
function voices(plant: Pick<Plant, "type" | "species">) {
  const { species } = plant, genus = species?.split(" ")[0], g = genus ? GENERA.get(genus) : undefined
  const own = species && Object.hasOwn(COMMON, species) ? (COMMON as Record<string, Common>)[species] : undefined
  // a genus speaks for its plants of the same type: an onion says nothing of the ornamental ones
  const near = own ?? (g?.all?.type === plant.type ? g?.all : undefined)
  const type = own?.type ?? plant.type, who = own ? (species as Species) : near && g!.who!
  // then its family speaks, for its plants that live alike
  const family = genus ? kinOf(genus) : undefined, whole = family ? FAMILIES[family] : undefined, kin = type && whole?.types.includes(type) ? whole : undefined
  return { genus, g, own, near, who, type, family, whole, kin }
}
/** In whose name a value stands in sources.tsv, the first that has it; and whether it comes from where the plant grows wild. */
export function speakers(plant: Pick<Plant, "type" | "species" | "wild">, value: string): { names: string[]; wild?: "measured" | "climate" } {
  const { genus, own, near, who, type, family, whole, kin } = voices(plant), seen = near ? {} : measured(plant.wild), names = [...(who ? [who] : []), ...(kin ? [family!] : []), ...(type ? [type] : [])]
  if (value === "pets") return { names: own?.pets ? [who!] : [...Object.entries(COMMON as Record<string, Common>).filter(([n, c]) => n.split(" ")[0] === genus && c.pets === "toxic").map(([n]) => n), ...(whole ? [family!] : [])] }
  if (value === "shelter" && !own && CLIMATE[plant.wild?.[0] ?? ""] !== undefined) return { names, wild: "climate" }
  return (value === "kind" && seen.kind) || (value === "light" && seen.light) ? { names: [], wild: "measured" } : { names }
}

export function careOf(plant: Pick<Plant, "type" | "species" | "wild">): Care {
  const { wild } = plant, { genus, g, own, near, who, type, family, whole, kin } = voices(plant), base = type ? BASE[type] : UNKNOWN, seen = near ? {} : measured(wild)
  // what nobody wrote of the plant or its genus, its family says, and then its type
  const kind = near?.kind ?? seen.kind ?? kin?.kind ?? base.kind
  const climate = CLIMATE[wild?.[0] ?? ""], usual = near?.shelter ?? kin?.shelter ?? base.shelter, tender = climate !== undefined && climate > 5
  // what comes from cold places bears more than the others of its genus, what comes from the tropics less; what comes from mild ones is not left to freeze
  const shelter = own || climate === undefined ? usual : tender ? Math.max(usual, climate) : near && climate > 0 ? Math.max(usual, 0) : near ? Math.min(usual, climate) : climate
  const [food, often] = FOOD[type ?? "tropical"]
  const minds = (what: "lime" | "salt" | "fluor") => near?.[what] ?? kin?.[what] ?? (type && KINDRED[type]?.[what]) ?? false
  return {
    level: own ? "species" : near ? "genus" : kin ? "family" : type ? "type" : "none", ...(who && { who }), ...(near && !own && { genus: genus! }), ...(!near && kin && { family: family! }), type,
    kind, days: kind === base.kind ? base.days : (base.days * WAIT[kind]) / WAIT[base.kind], from: base.from, shelter,
    light: near ? near.light : seen.light ?? kin?.light ?? (type ? LIGHT[type] : null), feed: near ? near.feed : (type && FEED[type]) ?? null,
    food: near?.food ?? kin?.food ?? food, often: near?.often ?? kin?.often ?? often,
    // what is toxic passes on to the whole genus or family, what is safe never does
    pets: own?.pets ?? (g?.toxic || whole?.pets === "toxic" ? "toxic" : null), lime: minds("lime"), salt: minds("salt"), fluor: minds("fluor"),
  }
}

/** The months of the northern half of the world, as they are at the home. */
export const monthsAt = ([from, to]: readonly [number, number], lat: number | null): [number, number] => {
  const turn = (m: number) => (lat !== null && lat < 0 ? ((m + 5) % 12) + 1 : m)
  return [turn(from), turn(to)]
}
/** The day since which something can be done that is done in these months, or the day it will be: never before `from`. */
export function season(months: readonly [number, number], lat: number | null, from: number, today: number): number {
  const [a, b] = monthsAt(months, lat), open = Math.max(from, today), first = (year: number, month: number) => dayNumber(`${year}-${String(month).padStart(2, "0")}-01`)
  for (let year = Number(isoDay(open).slice(0, 4)) - 1; ; year++) {
    const over = b < a ? year + 1 : year
    if ((b === 12 ? first(over + 1, 1) : first(over, b + 1)) > open) return Math.max(first(year, a), from)
  }
}
