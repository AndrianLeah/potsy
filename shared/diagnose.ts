// "Something wrong?", the part that is loaded when someone asks: which signs fit a plant, which question comes next, and the likeliest causes with what speaks for each.
// What tells the causes apart is in docs/research/trouble.md and garden-trouble.md, with its pages; the weights and the order of the questions are ours.
import { outside, shelterOf } from "./base.ts"
import { careOf, LIMY } from "./care.ts"
import { DAY } from "./day.ts"
import { asksOf, PLANNED, type Soil } from "./pot.ts"
import { sooner } from "./predict.ts"
import { reaches, type Sky, wear } from "./sky.ts"
import { sunAt } from "./sun.ts"
import { type Cause, CAUSES, type Part, type Sign, SIGNS } from "./trouble.ts"
import type { Answer, Home, Place, Plant } from "./types.ts"

/** Which plants something is for: one of `who`, all of `must`, none of `not`, as words with spaces between. */
interface Where { who?: string; must?: string; not?: string }
type Tags = ReadonlySet<string>
const words = new Map<string, string[]>(), list = (s: string) => words.get(s) ?? words.set(s, s.split(" ")).get(s)!
const fits = (tags: Tags, { who, must, not }: Where): boolean => (!who || list(who).some((w) => tags.has(w))) && (!must || list(must).every((w) => tags.has(w))) && !(not && list(not).some((w) => tags.has(w)))

const NAMED: Record<string, string> = { "Solanum lycopersicum": "tomato", "Solanum tuberosum": "potato", "Solanum melongena": "aubergine", "Capsicum annuum": "pepper", "Salvia rosmarinus": "rosemary" }
const KIN: Record<string, string> = { cucurbita: "cucurbit", cucumis: "cucurbit", citrullus: "cucurbit", brassica: "cabbage", eruca: "cabbage", raphanus: "cabbage", mammillaria: "cactus", opuntia: "cactus", kroenleinia: "cactus", schlumbergera: "cactus", rhipsalis: "cactus" }
/** What a plant is, as far as its troubles go: its type, its genus, and where it stands. */
export function tagsOf(plant: Plant, place: Place | undefined, tz: string): Set<string> {
  const { type } = careOf(plant), species = plant.species ?? "", genus = species.split(" ")[0]!.toLowerCase(), ground = plant.pot === "ground" || plant.pot === "bed"
  const tags = [type, genus, NAMED[species], KIN[genus], type?.endsWith("veg") && "veg", outside(place) ? "out" : "in", ground ? "ground" : "pot", !ground && plant.pot !== "large" && "small", tz.startsWith("Europe/") && "europe"]
  return new Set(tags.filter((t): t is string => !!t))
}

/** The signs that not every plant can have. */
const ONLY: Partial<Record<Sign, Where>> = {
  tips: { not: "veg" }, fall: { not: "veg" }, curl: { not: "orchid succulent" }, wrinkled: { who: "orchid succulent" }, sticky: { not: "veg" }, faded: { not: "veg" },
  // its leaves have holes of their own
  holes: { not: "monstera" },
  mines: { who: "tomato potato aubergine pepper citrus" },
  fruitspots: { who: "tomato aubergine pepper cucurbit fragaria" }, endrot: { who: "tomato aubergine pepper cucurbit" }, split: { who: "tomato" }, nofruit: { who: "fruitveg" },
  stem: { not: "veg" }, lanky: { not: "veg" }, crust: { must: "pot" }, streaks: { who: "tomato potato ocimum buxus" },
  buds: { not: "veg citrus fern palm" }, nobloom: { not: "veg herb fern palm" }, blossoms: { who: "fruitveg citrus" }, bolts: { who: "leafveg" },
  gnats: { must: "pot" }, cotton: { not: "veg" }, bumps: { not: "veg" }, cater: { must: "out" }, slugs: { must: "out" }, beetle: { must: "out" },
}
/** The signs to choose from, by the part of the plant. */
export const signsFor = (tags: Tags): [Part, Sign[]][] => (Object.entries(SIGNS) as [Part, readonly Sign[]][]).map(([part, all]): [Part, Sign[]] => [part, all.filter((s) => fits(tags, ONLY[s] ?? {}))]).filter(([, all]) => all.length)

const FUZZY = "tomato potato cucurbit ocimum vitis lactuca"
/** The questions, the easiest to answer first. The last answer of each is that it is none of these, or that one cannot look. */
const ASKS = {
  look: {
    ring: { not: "cucurbit rosa" }, target: { who: "tomato potato olea" }, blackish: { who: "rosa" }, orange: { who: "rosa mentha pelargonium phaseolus allium" }, angular: { who: "cucurbit ocimum lactuca" }, oily: { who: "vitis" }, argent: { who: "cucurbita" },
    watery: { not: "rosa olea buxus" }, bleached: { not: "veg" }, drops: { must: "in" }, powder: {}, dots: {}, silvery: { not: "cucurbita" }, corky: { who: "succulent pelargonium tropical climber", must: "pot" }, mosaic: {}, nolook: {},
  },
  which: { old: {}, new: {}, all: {}, veins: { who: "veg rosa" }, nowhich: {} },
  patch: { spreads: { who: "tomato" }, papery: {}, furry: { who: "cucurbit fragaria" }, nopatch: {} },
  chew: { trail: { must: "out" }, pinholes: { who: "cabbage aubergine tomato" }, notches: { who: "shrub flowers fragaria" }, lace: { who: "rosa" }, bored: { who: "pelargonium" }, ragged: {}, nochew: {} },
  bug: { tufts: {}, striped: { who: "rosemary salvia lavandula thymus" }, hops: { who: "cabbage aubergine tomato" }, nobug: {} },
  mouldy: { onsoil: { must: "pot" }, whitedust: {}, greyfur: {}, underleaf: { who: FUZZY }, nomouldy: {} },
  under: { shells: {}, fluff: {}, crowd: {}, flies: {}, nounder: {} },
  fuzz: { whitefuzz: {}, greyfuzz: {}, nofuzz: {} },
  near: { heater: {}, sunny: {}, draught: {}, nonear: {} },
  light: { lit: {}, gloomy: {}, nolight: {} },
  soil: { wetsoil: {}, moistsoil: {}, drysoil: {}, nosoil: {} },
  changed: { newpot: { must: "pot" }, newplace: { must: "pot" }, nochanged: {} },
  paper: { crawl: {}, dash: {}, still: {}, nopaper: {} },
  roots: { firm: {}, rotten: {}, shrivelled: { who: "orchid" }, circling: { not: "orchid ground" }, few: { not: "orchid ground" }, waxy: { not: "orchid ground" }, knobbly: { who: "cabbage" }, noroots: {} },
} as const satisfies Record<string, Record<string, Where>>
export type Ask = keyof typeof ASKS
type Words<T> = T extends unknown ? keyof T : never
export type Said = Words<(typeof ASKS)[Ask]> & string
/** The last answer of each question says nothing: one cannot look, or it is none of these. */
const UNSURE = ["nowhich", "nolight", "nosoil", "nopaper", "noroots"] as const, NONE = ["nolook", "nopatch", "nochew", "nobug", "nomouldy", "nounder", "nofuzz", "nonear", "nochanged"] as const
export type Skip = (typeof UNSURE | typeof NONE)[number]
const within = (all: readonly string[], word: string) => all.includes(word)
export const isUnsure = (word: string) => within(UNSURE, word)
export const isSkip = (word: string): word is Skip => isUnsure(word) || within(NONE, word)
export const QUESTIONS = Object.keys(ASKS) as Ask[]
const SAYS = Object.fromEntries(QUESTIONS.map((q) => [q, Object.entries(ASKS[q]) as [Said, Where][]])) as Record<Ask, [Said, Where][]>
export const isSaid = (word: string): word is Said => QUESTIONS.some((q) => Object.hasOwn(ASKS[q], word))
const one = (said: readonly Said[], of: string) => said.some((w) => list(of).includes(w))
/** When a question makes sense at all; that it also decides something is worked out. */
const WHEN: Record<Ask, (any: (signs: string) => boolean, tags: Tags, said: readonly Said[]) => boolean> = {
  which: (any, tags) => any("yellow faded") || (tags.has("tomato") && any("curl spots")),
  look: (any) => any("spots"),
  patch: (any) => any("fruitspots"),
  chew: (any) => any("holes"),
  bug: (any) => any("beetle"),
  mouldy: (any) => any("mould"),
  under: (any) => any("sticky"),
  // what powder, dots or silver are is clear without turning the leaf over
  fuzz: (any, tags, said) => fits(tags, { who: FUZZY }) && !said.includes("underleaf") && (any("spots") ? one(said, "watery angular oily target ring nolook") : any("yellow")),
  near: (any, tags, said) => tags.has("in") && (any("tips curl") || (any("fall") && said.includes("moistsoil"))),
  light: (any, tags) => tags.has("in") && any("slow nobloom lanky"),
  // bark says nothing, and the roots of an orchid are in sight
  soil: (any, tags) => !tags.has("orchid") && any("yellow limp fall slow tips curl wrinkled buds stem"),
  changed: (any) => any("fall slow buds limp"),
  paper: (any, _, said) => any("faded curl buds webs") || (any("spots") && one(said, "dots silvery nolook")),
  // nobody slides a plant out of its pot, or pulls it up, where dry soil says it already
  roots: (any, tags, said) => !said.includes("drysoil") && (tags.has("small") ? any("yellow limp fall slow tips wrinkled stem") : tags.has("cabbage") && any("limp slow")),
}

/** What the app knows by itself that speaks for a cause. */
export type Clue = "moist" | "late" | "cold" | "hard" | "fluor" | "faster" | "hot" | "repotted" | "winter" | "dim" | "bright" | "rainy"
/** What the app knows of a pot. What is missing is not known. */
export interface Signs {
  /** Of the last looks at the soil, how many found it still moist. */ looks: number; moist: number
  /** Of the last waterings, how many came long after it was dry. */ waters: number; late: number
  /** The coldest night of late, if it was too cold for this plant. */ cold?: number
  /** The hottest of these days, if it was hot. */ hot?: number
  /** It minds lime, and the water is hard; false when it is not so. */ lime?: boolean
  /** It minds fluoride. Whether the water has any the app does not know. */ fluor?: true
  faster?: boolean
  /** Days since it got a new pot. */ repotted?: number
  /** The season in which little grows. */ winter?: boolean
  out?: boolean
  /** No pot around it. */ ground?: boolean
  /** Hours of sun, too few or too many for it. */ dim?: number; bright?: number
  /** Of the last seven days, on how many it rained on it. */ rainy?: number
}

type Weights = Partial<Record<Sign | Said, number>>
/** Rules it out. */
const NO = -Infinity
/** What speaks for each cause among the signs and the answers, and against it below zero. */
const RULES: Record<Cause, Weights & { for?: Where }> = {
  age: { yellow: 1.5, fall: 0.8, old: 2.5, new: NO, all: NO, veins: NO },
  wet: { yellow: 3, limp: 1.8, fall: 2.5, slow: 1.5, tips: 1.2, stem: 1, curl: 0.8, wrinkled: 1.5, buds: 1.2, sticky: 0.5, mould: 0.5, gnats: 1, wetsoil: 5, moistsoil: -0.5, drysoil: -6, all: 1, new: -1, nounder: 3, rotten: -2, few: -3, circling: -3, waxy: -2, shrivelled: -2, veins: -1, newplace: -0.5 },
  dry: { yellow: 2.2, limp: 3, tips: 2.5, fall: 2.3, curl: 2.5, wrinkled: 2.5, slow: 1, buds: 2, blossoms: 1, old: 0.3, new: -1, wetsoil: NO, moistsoil: -2, drysoil: 6, rotten: -5, shrivelled: 6, circling: -2, few: -1, waxy: -2, nonear: 0.5, heater: -0.5, sunny: -0.5 },
  light: { yellow: 2, slow: 2.2, lanky: 6, faded: 2, fall: 1.5, nobloom: 3, new: -1, gloomy: 3, lit: -3, sunny: NO, wetsoil: 0.5 },
  sun: { for: { not: "veg" }, spots: 1.5, tips: 2, faded: 1.5, curl: 1, bleached: 5, sunny: 5, nonear: -2, heater: -2, ring: -1, watery: -1, powder: -3, dots: -2, silvery: -2, orange: NO, blackish: NO, corky: -2, mosaic: -3, drops: -1, gloomy: NO },
  cold: { yellow: 1, limp: 1.5, fall: 1.5, stem: 1.5, tips: 0.5, curl: 1, buds: 1, all: 0.5, moistsoil: 0.5, wetsoil: -0.5 },
  heat: { limp: 2.2, buds: 1, curl: 1, drysoil: -2, wetsoil: -2, rotten: NO },
  air: { for: { must: "in", not: "succulent" }, tips: 2.5, curl: 2, buds: 1.5, heater: 3, nonear: -0.5, draught: -1, sunny: -1 },
  draught: { for: { must: "in" }, tips: 1, yellow: 0.8, fall: 1.5, curl: 1, draught: 6, nonear: -1, heater: -2 },
  lime: { yellow: 1, tips: 2, faded: 1.5, crust: 1, new: 2, old: -2, all: -1, heater: -2, sunny: -2 },
  fluor: { for: { must: "pot" }, tips: 2, heater: -2, sunny: -2 },
  feed: { yellow: 1.8, slow: 2.5, faded: 2.5, nobloom: 1.5, new: 0.7, circling: 0.5, gloomy: -1, newpot: -2, wetsoil: -0.5, veins: -0.5 },
  salt: { for: { must: "pot" }, crust: 6, tips: 1.5, slow: 0.5 },
  pot: { for: { must: "pot" }, yellow: 0.8, tips: 1, slow: 2, limp: 1.5, fall: 0.5, circling: 8, firm: -1, few: NO, rotten: -2, drysoil: 1, newpot: NO },
  bigpot: { for: { must: "pot" }, yellow: 1, tips: 0.2, slow: 1, limp: 1, fall: 1, few: 9, wetsoil: 1.5, drysoil: -3, firm: -1, circling: NO, rotten: 0.5, newpot: 1 },
  moved: { for: { must: "pot" }, yellow: 0.9, slow: 1, limp: 1, fall: 3, buds: 2.5, blossoms: 1.5, newpot: 4, newplace: 4, nochanged: -3, moistsoil: 1.4 },
  rest: { for: { not: "veg" }, slow: 3, nobloom: 1, newplace: -1, gloomy: -0.5 },
  splash: { for: { must: "in" }, spots: 1.5, drops: 5, bleached: 0.5, ring: -1, watery: -1, powder: -2, dots: -2, silvery: -2, corky: -2, mosaic: -2 },
  rot: { stem: 5, tips: 0.3, limp: 1.5, yellow: 1, fall: 1, wrinkled: 1.5, slow: 0.5, wetsoil: 2.5, rotten: 10, firm: -4, shrivelled: -2, drysoil: -0.5, moistsoil: -0.5 },
  topmould: { for: { must: "pot" }, mould: 2.5, onsoil: 6, whitedust: NO, greyfur: NO, underleaf: NO },
  fungus: { for: { not: "buxus" }, spots: 2.5, yellow: 0.3, ring: 5, target: 2, watery: 1, bleached: -1, drops: -2, powder: -1, dots: -2, silvery: -2, orange: -3, blackish: -3, corky: -3, mosaic: -2, angular: -1, oily: -2, argent: NO },
  bacteria: { for: { not: "rosa olea buxus vitis" }, spots: 1, watery: 5, ring: 1.5, angular: 1, bleached: -2, powder: NO, dots: -2, silvery: -2, orange: NO, corky: -2, mosaic: -2, argent: NO },
  greymould: { mould: 2.5, spots: 0.5, buds: 0.8, fruitspots: 1, greyfur: 6, furry: 6, onsoil: NO, whitedust: NO, underleaf: NO, whitefuzz: NO, ring: -1, powder: NO },
  mildew: { spots: 1.5, mould: 2, curl: 0.5, powder: 6, whitedust: 6, ring: -2, dots: -1, bleached: -2, onsoil: NO, greyfur: NO, underleaf: NO, whitefuzz: -2, argent: NO, orange: NO, blackish: -3, angular: -2, silvery: -3, greyfuzz: NO },
  oedema: { for: { who: "succulent pelargonium tropical climber", must: "pot" }, spots: 0.8, corky: 7 },
  virus: { spots: 0.6, curl: 0.8, faded: 0.5, slow: 0.3, mosaic: 7 },
  coolrest: { for: { who: "phalaenopsis dendrobium cymbidium cactus clivia", must: "in" }, nobloom: 2.8, lit: 3, gloomy: -1.5 },
  gnats: { gnats: 6 },
  whitefly: { white: 6, sticky: 2, flies: 6, curl: 0.3 },
  mealybugs: { cotton: 6, sticky: 2.2, fluff: 6, slow: 0.3, curl: 0.3 },
  scale: { bumps: 6, sticky: 2.5, shells: 6, fall: 0.3, yellow: 0.3 },
  aphids: { shoots: 6, sticky: 2.2, curl: 1.8, crowd: 6 },
  mites: { for: { not: "buxus" }, webs: 6, spots: 1.2, faded: 2, fall: 0.3, yellow: 0.3, tips: 0.3, curl: 0.3, dots: 5, crawl: 6, dash: -3, still: -4, silvery: 0.5, powder: -1, argent: NO },
  thrips: { spots: 0.8, faded: 1, curl: 1, buds: 1, silvery: 6, dots: 1.5, dash: 6, crawl: -3, still: -4, argent: NO },
  rootbugs: { for: { must: "pot", not: "orchid" }, slow: 0.5, tips: 0.2, stem: 0.2, wrinkled: 0.2, yellow: 0.3, limp: 0.3, fall: 0.3, waxy: 14 },
  lateblight: { for: { who: "tomato potato" }, spots: 2, streaks: 4, fruitspots: 3, mould: 2, limp: 0.5, watery: 5, whitefuzz: 6, underleaf: 6, spreads: 3, target: -2, ring: -1, nofuzz: -1.5, papery: -3, powder: NO, dots: NO, silvery: NO, mosaic: NO, onsoil: NO },
  earlyblight: { for: { who: "tomato potato" }, spots: 2.5, yellow: 1, fruitspots: 0.5, target: 5, ring: 1.5, old: 1, new: -2, watery: -2, whitefuzz: NO, underleaf: NO, powder: NO, dots: NO, silvery: NO, mosaic: NO, nofuzz: 0.5 },
  endrot: { endrot: 8 },
  splitting: { split: 8 },
  scald: { for: { who: "tomato aubergine pepper cucurbit" }, fruitspots: 1.5, papery: 6 },
  setfail: { for: { who: "fruitveg citrus" }, blossoms: 3, nofruit: 3.5 },
  pollen: { for: { who: "cucurbit" }, nofruit: 4.5, blossoms: 2 },
  leafroll: { for: { who: "tomato" }, curl: 4, old: 2, new: -3, all: -1, mosaic: NO },
  silver: { for: { who: "cucurbita" }, spots: 1, argent: 8 },
  miner: { for: { who: "tomato potato aubergine pepper" }, mines: 6, fruitspots: 0.5 },
  citrusminer: { for: { who: "citrus" }, mines: 6, curl: 1.5 },
  downy: { for: { who: "cucurbit ocimum vitis lactuca" }, yellow: 2, spots: 2.5, mould: 1.5, angular: 5, oily: 5, greyfuzz: 6, whitefuzz: 5, underleaf: 6, powder: -4, argent: NO, dots: -2, mosaic: -2, silvery: -2, nofuzz: -2, onsoil: NO, whitedust: NO },
  slugs: { for: { must: "out" }, slugs: 7, holes: 2.5, trail: 6, pinholes: -3, notches: -2, lace: -3, bored: -3, ragged: -0.5 },
  fleabeetle: { for: { who: "cabbage aubergine tomato", must: "out" }, holes: 1.5, beetle: 1, pinholes: 6, hops: 8 },
  cater: { for: { not: "buxus" }, cater: 7, holes: 2, ragged: 5, trail: -3, pinholes: -3, notches: -2, bored: -1, lace: 0.5 },
  clubroot: { for: { who: "cabbage" }, slow: 1.5, limp: 1.5, yellow: 0.3, knobbly: 9 },
  blackspot: { for: { who: "rosa" }, spots: 3, yellow: 1.5, fall: 2, blackish: 6, orange: -3, powder: -4, dots: -3, watery: -2 },
  rust: { for: { who: "rosa mentha pelargonium phaseolus allium" }, spots: 2, yellow: 0.5, orange: 7, blackish: -2, powder: -3 },
  sawfly: { for: { who: "rosa", must: "out" }, holes: 2, cater: 3, lace: 6 },
  boxmoth: { for: { who: "buxus" }, webs: 7, cater: 7, holes: 2, fall: 1.5, yellow: 0.5 },
  boxblight: { for: { who: "buxus" }, streaks: 6, spots: 3, fall: 2.5, yellow: 1 },
  bronze: { for: { who: "pelargonium", must: "out" }, holes: 1.5, buds: 2, cater: 4, stem: 1, bored: 7 },
  weevil: { for: { who: "shrub flowers fragaria", must: "out" }, holes: 1, notches: 6, limp: 0.3 },
  peacock: { for: { who: "olea" }, spots: 3, fall: 2, yellow: 0.5, target: 4, ring: 2 },
  japan: { for: { must: "out europe" }, beetle: 2, tufts: 8, striped: NO, hops: NO, nobug: NO },
  beetles: { for: { must: "out" }, beetle: 2.5, holes: 0.3, striped: NO, hops: NO },
  rosemary: { for: { who: "rosemary salvia lavandula thymus", must: "out" }, beetle: 3, holes: 1.5, striped: 7, tufts: NO, hops: NO, nobug: -3 },
  bolt: { for: { who: "leafveg" }, bolts: 8 },
  magnesium: { for: { who: "veg rosa" }, yellow: 1, veins: 5, new: -2 },
  fusarium: { for: { who: "ocimum" }, streaks: 6, stem: 2, limp: 1.5, slow: 0.5, fall: 1 },
}

/** What the app knows that speaks for each cause, or against it. */
function heard(cause: Cause, s: Signs): [number, Clue?] {
  const part = (some: number, all: number, least: number) => (all >= least ? some / all : undefined)
  const rain = (much: number): [number, Clue?] => (s.rainy === undefined ? [0] : s.rainy >= 3 ? [much, "rainy"] : [s.rainy ? 0 : -1])
  switch (cause) {
    case "wet": { const p = part(s.moist, s.looks, 3); return p === undefined ? [0] : p >= 0.6 ? [4, "moist"] : p <= 0.2 ? [-1] : [0] }
    case "rot": case "bigpot": { const p = part(s.moist, s.looks, 3); return p !== undefined && p >= 0.6 ? [1, "moist"] : cause === "bigpot" && s.repotted !== undefined ? [1, "repotted"] : [0] }
    case "dry": { const p = part(s.late, s.waters, 2); return p === undefined ? [0] : p >= 0.5 ? [4, "late"] : [0] }
    case "cold": return s.cold === undefined ? [s.winter === false ? (s.out ? NO : -2) : 0] : [5, "cold"]
    case "heat": return s.hot === undefined ? [s.winter ? NO : 0] : [5, "hot"]
    case "setfail": return s.hot !== undefined ? [3, "hot"] : s.cold !== undefined ? [3, "cold"] : [0]
    case "lime": return s.lime ? [4, "hard"] : [s.lime === false ? -1.5 : 0]
    // of a plant of which nobody wrote it, it is not said
    case "fluor": return s.fluor ? [1.5, "fluor"] : [NO]
    case "feed": return [s.repotted === undefined ? 0 : -2]
    case "pot": return s.faster ? [5, "faster"] : [s.repotted === undefined ? 0 : -3]
    case "moved": return s.repotted === undefined ? [0] : [4, "repotted"]
    case "rest": return s.winter ? [5, "winter"] : [s.winter === false ? NO : 0]
    case "light": return s.dim === undefined ? [0] : [3, "dim"]
    case "sun": return s.bright === undefined ? [0] : [3, "bright"]
    case "lateblight": case "downy": return rain(3)
    case "blackspot": case "boxblight": case "splitting": return rain(2)
    case "slugs": case "greymould": case "pollen": return s.rainy !== undefined && s.rainy >= 3 ? [1, "rainy"] : [0]
    default: return [0]
  }
}

/** What is known of a plant before anyone ticks anything. `not`: what did not help, or what someone says it is not. */
export interface Known { tags: Tags; signs: Signs; not: readonly Cause[] }
export interface Guess { cause: Cause; much: number; /** What speaks for it: of what was seen, of the answers, and of what the app knows. */ seen: Sign[]; said: Said[]; clue?: Clue }
const INSECTS: readonly string[] = SIGNS.insects
/** A sign that it does not explain speaks a little against a cause. */
const LEFT = 1
/** An insect that is plainly there. */
const PLAIN = 3

/** The likeliest first, without those that come with it. */
function guessed(seen: readonly Sign[], said: readonly Said[], { tags, signs, not }: Known): Guess[] {
  return CAUSES.flatMap((cause): Guess[] => {
    const rule = RULES[cause], weight = (w: Sign | Said) => rule[w] ?? 0, why = seen.filter((s) => weight(s) > 0)
    if (!why.length || not.includes(cause) || (rule.for && !fits(tags, rule.for))) return []
    const [by, clue] = heard(cause, signs), left = seen.filter((s) => !INSECTS.includes(s) && !weight(s)).length
    const much = seen.reduce((n, s) => n + weight(s), 0) + said.reduce((n, s) => n + weight(s), by) - left * LEFT
    return much > 0 ? [{ cause, much, seen: why, said: said.filter((s) => weight(s) > 0), ...(clue && { clue }) }] : []
  }).sort((a, b) => b.much - a.much)
}
/** How many are shown beside the likeliest, and how likely they are at least, against it. */
const OTHERS = 2, LEAST = 0.2
export function causes(seen: readonly Sign[], said: readonly Said[], known: Known): { first: Guess | undefined; others: Guess[]; beside: Guess[] } {
  const all = guessed(seen, said, known), hurt = seen.some((s) => !INSECTS.includes(s))
  // insects that explain nothing else of what was seen are not why the plant is unwell
  const first = (hurt && all.find((g) => g.seen.some((s) => !INSECTS.includes(s)))) || all[0]
  const beside: Guess[] = [], others: Guess[] = []
  for (const g of all) {
    if (g === first) continue
    const own = g.seen.filter((s) => INSECTS.includes(s) && RULES[g.cause][s]! >= PLAIN && (RULES[first!.cause][s] ?? 0) < PLAIN)
    if (own.length) { if (!beside.some((b) => b.seen.some((s) => own.includes(s)))) beside.push(g); continue }
    if (others.length < OTHERS && g.much >= first!.much * LEAST) others.push(g)
  }
  return { first, others, beside }
}

/** Two questions; a third only if the two likeliest are still this close. */
const USUAL = 2, MOST = 3, CLOSE = 1
/** The question whose answers would put different causes first, the easiest of them; none when it would change nothing. */
function asked(seen: readonly Sign[], said: readonly Said[], known: Known): { ask: Ask; answers: Said[] } | undefined {
  const done = QUESTIONS.filter((q) => SAYS[q].some(([word]) => said.includes(word)))
  if (done.length >= MOST) return
  if (done.length === USUAL) { const { first, others } = causes(seen, said, known); if (!first || !others[0] || first.much - others[0].much > CLOSE) return }
  const any = (signs: string) => list(signs).some((s) => seen.includes(s as Sign))
  for (const ask of QUESTIONS) {
    if (done.includes(ask) || !WHEN[ask](any, known.tags, said)) continue
    const answers = SAYS[ask].filter(([word, where]) => fits(known.tags, where) && !said.includes(word)).map(([word]) => word)
    if (new Set(answers.map((a) => causes(seen, [...said, a], known).first?.cause)).size > 1) return { ask, answers }
  }
}
export interface Question { ask: Ask; answers: Said[]; /** Which one it is, of how many at most. */ nth: number; of: number }
export function nextQuestion(seen: readonly Sign[], said: readonly Said[], known: Known): Question | undefined {
  const is = asked(seen, said, known)
  if (!is) return
  const more = (said: readonly Said[]): number => { const next = asked(seen, said, known); return next ? 1 + Math.max(...next.answers.map((a) => more([...said, a]))) : 0 }
  const nth = QUESTIONS.filter((q) => SAYS[q].some(([word]) => said.includes(word))).length + 1
  return { ...is, nth, of: nth + Math.max(...is.answers.map((a) => more([...said, a]))) }
}
/** The question an answer belongs to. */
export const askOf = (word: Said): Ask => QUESTIONS.find((q) => Object.hasOwn(ASKS[q], word))!

/** Of the water, the light, the air or the pot: nothing that the plants around it could catch. Of all the others the app does not say so. */
const ALONE = "wet dry light sun cold heat air draught lime fluor feed salt pot bigpot moved splash oedema coolrest endrot splitting scald setfail pollen bolt magnesium"
export const alone = (cause: Cause): boolean => list(ALONE).includes(cause)

/** How far back each sign goes. */
const LOOKS = 5, SOME_WEEKS = 35 * DAY, MONTHS = 60 * DAY
/** This many times later than the app would have asked: it stood dry. */
const LATE = 1.6
/** An afternoon this hot makes leaves hang also where the soil is moist. */
const WARM = 30
/** A day with this much rain wets the leaves, in mm. */
const WET = 1
export function signsOf(plant: Plant, place: Place | undefined, answers: readonly Answer[], soil: Soil, sky: Sky, home: Pick<Home, "hardness"> | undefined, now: number): Signs {
  const list = answers.filter((a) => !a.undone && a.at <= now).sort((a, b) => a.at - b.at), today = sky.clock.day(now), out = outside(place), care = careOf(plant), spot = soil.spot
  const looked = list.filter((a) => (a.kind === "moist" || a.kind === "watered") && now - a.at < MONTHS).slice(-LOOKS)
  let waters = 0, late = 0, full: number | undefined, moist = 0
  const ask = asksOf(soil).ask!
  for (const a of list) {
    if (a.kind === "moist") moist = a.at
    if (a.kind !== "watered" && a.kind !== "all") continue
    // the day of a planned one is not known
    if (a.note === PLANNED) { full = undefined; continue }
    if (full !== undefined && now - a.at < MONTHS) {
      waters++
      // moist not long before: it was not dry for long
      const from = Math.max(full, moist)
      if (wear({ at: from, x: 0, lo: 0 }, a.at, spot, sky).x > ask * LATE) late++
    }
    full = a.at
  }
  const last = (days: number) => Array.from({ length: days }, (_, i) => sky.at(today - i)).filter((w) => w !== undefined), week = last(7)
  const cold = Math.min(...last(10).map((w) => w.tmin)), hot = Math.max(...last(3).map((w) => w.tmax)), repotted = list.findLast((a) => a.kind === "repotted")
  // the light of these two weeks, against that of the whole year
  const light = Array.from({ length: 14 }, (_, i) => sky.typical(today - i, false)).reduce((a, b) => a + b) / 14, sun = (out ? sunAt(place!, sky.lat, today) : undefined) ?? null
  return {
    looks: looked.length, moist: looked.filter((a) => a.kind === "moist").length, waters, late, out, ground: spot?.ground ?? false, winter: light < 0.9,
    ...(out && cold < shelterOf(plant) && { cold }), ...(out && hot >= WARM && { hot }),
    ...(home && home.hardness !== null && { lime: care.lime && home.hardness > LIMY }),
    // in the ground it does not gather
    ...(care.fluor && plant.pot !== "ground" && plant.pot !== "bed" && { fluor: true as const }),
    ...(sooner(soil.past) && { faster: true }),
    ...(repotted && now - repotted.at < SOME_WEEKS && { repotted: today - sky.clock.day(repotted.at) }),
    ...(sun !== null && care.light === "sun" && sun < 3 && { dim: sun }), ...(sun !== null && (care.light === "half" || care.light === "bright") && sun >= 5 && { bright: sun }),
    ...(reaches(place) === 1 && week.length === 7 && { rainy: week.filter((w) => w.rain >= WET).length }),
  }
}
