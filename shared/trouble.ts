// "Something wrong?": from what someone sees on a plant, and from how its pot was treated, the likeliest causes. Where each comes from is written in docs/research/trouble.md.
import { outside, shelterOf } from "./base.ts"
import { careOf, LIMY } from "./care.ts"
import { DAY } from "./day.ts"
import { asksOf, PLANNED, type Soil } from "./pot.ts"
import { sooner } from "./predict.ts"
import { type Sky, wear } from "./sky.ts"
import { sunAt } from "./sun.ts"
import type { Answer, Home, Place, Plant } from "./types.ts"

/** After so many days nobody remembers whether it helped. */
export const FORGET = 60

/** What someone sees, and the answers to the one question about it. */
export const ASKED = {
  yellow: ["old", "new", "all"],
  tips: ["heater", "sun", "crust", "none"],
  limp: ["dry", "wet", "moist"],
  spots: ["ring", "pale", "splash", "powder"],
  insects: ["soil", "white", "cotton", "webs", "shoots"],
  slow: ["moved", "dim", "none"],
} as const
export type Symptom = keyof typeof ASKED
export const CAUSES = ["age", "wet", "dry", "light", "sun", "cold", "heat", "air", "lime", "fluor", "feed", "salt", "pot", "moved", "rest", "splash", "fungus", "mildew", "gnats", "whitefly", "mealybugs", "mites", "aphids"] as const
export type Cause = (typeof CAUSES)[number]
export type Sign = "moist" | "late" | "cold" | "hard" | "fluor" | "faster" | "hot" | "repotted" | "winter" | "dim" | "bright"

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
}
export interface Guess { cause: Cause; /** What speaks for it, among the things the app knows. */ sign?: Sign }

/** How likely each cause is when nothing else is known: ours, in the order the sources put them. */
const LIKELY: { [S in Symptom]: Record<(typeof ASKED)[S][number], Partial<Record<Cause, number>>> } = {
  yellow: {
    old: { age: 4, wet: 3, dry: 2.5, light: 2, feed: 1.8, pot: 1, moved: 0.9, cold: 0.8 },
    new: { lime: 3, feed: 2.5, wet: 2, light: 1 },
    all: { wet: 4, dry: 2.2, light: 2, feed: 1.8, cold: 1.5, moved: 1, pot: 0.8 },
  },
  tips: {
    heater: { air: 5, dry: 2.5, salt: 1 },
    sun: { sun: 5, dry: 2.5 },
    crust: { salt: 6, lime: 2 },
    none: { dry: 3, air: 2.5, lime: 2, fluor: 2, salt: 1.5, wet: 1.2, pot: 1 },
  },
  limp: {
    dry: { dry: 10, pot: 3 },
    wet: { wet: 10, cold: 1 },
    moist: { moved: 2.4, heat: 2.2, cold: 2, wet: 1.8 },
  },
  spots: {
    ring: { fungus: 4, wet: 2, sun: 1 },
    pale: { sun: 5, splash: 2, mites: 1.5 },
    splash: { splash: 5, sun: 1.5 },
    powder: { mildew: 5, mites: 3, fungus: 1 },
  },
  insects: {
    soil: { gnats: 5 },
    white: { whitefly: 5, mealybugs: 1 },
    cotton: { mealybugs: 5, mildew: 1 },
    webs: { mites: 5, aphids: 1 },
    shoots: { aphids: 5, mealybugs: 1 },
  },
  slow: {
    moved: { moved: 5, rest: 2, light: 1.5 },
    dim: { light: 5, rest: 2, feed: 1 },
    none: { rest: 3, feed: 2.5, light: 2.2, pot: 2, wet: 1.5, moved: 1 },
  },
}

/** What speaks for each cause, with its weight; a weight below zero speaks against it, and -Infinity rules it out. */
function heard(cause: Cause, s: Signs): [number, Sign?] {
  const share = (part: number, all: number, least: number) => (all >= least ? part / all : undefined)
  switch (cause) {
    case "wet": { const p = share(s.moist, s.looks, 3); return p === undefined ? [0] : p >= 0.6 ? [4, "moist"] : p <= 0.2 ? [-1] : [0] }
    case "dry": { const p = share(s.late, s.waters, 2); return p === undefined ? [0] : p >= 0.5 ? [4, "late"] : [0] }
    case "cold": return s.cold === undefined ? [0] : [5, "cold"]
    case "heat": return s.hot === undefined ? [s.winter ? -Infinity : 0] : [5, "hot"]
    case "lime": return s.lime ? [4, "hard"] : [s.lime === false ? -1.5 : 0]
    // of a plant of which nobody wrote it, it is not said
    case "fluor": return s.fluor ? [1.5, "fluor"] : [-Infinity]
    case "pot": return s.ground ? [-Infinity] : s.faster ? [5, "faster"] : [0]
    case "moved": return s.repotted === undefined ? [0] : [4, "repotted"]
    case "rest": return s.winter ? [5, "winter"] : [s.winter === false ? -Infinity : 0]
    case "light": return s.dim === undefined ? [0] : [3, "dim"]
    case "sun": return s.bright === undefined ? [0] : [3, "bright"]
    // the heating dries the air of a room
    case "air": return [s.out ? -Infinity : 0]
    default: return [0]
  }
}
/** The likeliest first. `not`: those that did not help, or that someone says it is not. */
export function causes(symptom: Symptom, detail: string, signs: Signs, not: readonly string[] = []): Guess[] {
  const likely = (LIKELY[symptom] as Record<string, Partial<Record<Cause, number>>>)[detail] ?? {}
  return (Object.entries(likely) as [Cause, number][]).flatMap(([cause, usual]) => {
    const [weight, sign] = heard(cause, signs)
    return not.includes(cause) || usual + weight <= 0 ? [] : [{ cause, sign, much: usual + weight }]
  }).sort((a, b) => b.much - a.much).map(({ cause, sign }) => ({ cause, ...(sign && { sign }) }))
}

/** How far back each sign goes. */
const LOOKS = 5, SOME_WEEKS = 35 * DAY, MONTHS = 60 * DAY
/** This many times later than the app would have asked: it stood dry. */
const LATE = 1.6
/** An afternoon this hot makes leaves hang also where the soil is moist. */
const WARM = 30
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
  const last = (days: number) => Array.from({ length: days }, (_, i) => sky.at(today - i)).filter((w) => w !== undefined)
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
  }
}

export interface Told { id: string; symptom: Symptom; detail: string; cause: Cause; at: number }
/** What a trouble was taken for. A word that this version does not know: as if nothing had been said. */
export function toldOf(a: Answer): Told | undefined {
  const [symptom = "", detail = "", cause = ""] = a.kind === "trouble" ? (a.note ?? "").split(".") : []
  if (!Object.hasOwn(ASKED, symptom) || !(ASKED[symptom as Symptom] as readonly string[]).includes(detail) || !(CAUSES as readonly string[]).includes(cause)) return
  return { id: a.id, symptom: symptom as Symptom, detail, cause: cause as Cause, at: a.at }
}
const inOrder = (answers: readonly Answer[]) => answers.filter((a) => !a.undone && (a.kind === "trouble" || a.kind === "better" || a.kind === "same")).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
/** The trouble nobody has said yet whether it is over. */
export const open = (answers: readonly Answer[]): Told | undefined => { const last = inOrder(answers).at(-1); return last && toldOf(last) }
/** The causes that did not help with this symptom, since it last got better. */
export function ruled(answers: readonly Answer[], symptom: Symptom): Cause[] {
  let out: Cause[] = [], last: Told | undefined
  for (const a of inOrder(answers)) {
    if (a.kind === "trouble") { last = toldOf(a); continue }
    if (last?.symptom === symptom) out = a.kind === "better" ? [] : [...out, last.cause]
    last = undefined
  }
  return out
}
/** Too much water: 1, wait longer with this pot. Too little: -1, less. Until someone says that it did not help. */
export function leans(answers: readonly Answer[]): -1 | 0 | 1 {
  let by: -1 | 0 | 1 = 0, cause: Cause | undefined
  for (const a of inOrder(answers)) {
    // said of the last trouble: another one takes nothing back
    if (a.kind === "same" && (cause === "wet" || cause === "dry")) by = 0
    cause = toldOf(a)?.cause
    if (cause === "wet") by = 1
    if (cause === "dry") by = -1
  }
  return by
}
