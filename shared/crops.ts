// Vegetables and herbs that live one season: when to sow them, when they are ready, and how they drink in the open ground. The sources of every row are in docs/research/garden.md.
import { outside } from "./base.ts"
import { COMMON } from "./common.ts"
import { DAY, dayNumber } from "./day.ts"
import type { Sky } from "./sky.ts"
import type { Answer, Home, Place, Plant } from "./types.ts"

type Weeks = readonly [from: number, to: number]
export interface Crop {
  /** Those of a family take the same from the soil and pass on the same diseases. */
  family: "nightshade" | "gourd" | "legume" | "onion" | "cabbage" | "beet" | "carrot" | "daisy" | "grass" | "mint"
  /** In a seedbed first, straight where it grows, or as a clove or a tuber. */
  start: "bed" | "straight" | "set"
  /** It dies in the frost: its weeks count from the last frost of a late year, those of the others from the usual one. */
  tender?: true
  /** Weeks from the last frost of spring: into the seedbed, and into its place. */
  bed?: Weeks; out: Weeks
  /** Weeks from the first frost of autumn: a second time, or the end of a spring that goes on into the summer. */
  autumn?: Weeks; until?: number
  /** Days until the harvest, and from when they are counted. */
  days: Weeks; from: "sow" | "out"
  /** Its days already have a winter in them. */
  winter?: true
  /** By FAO: how much it drinks against the weather when small and when grown, how deep its roots go in metres, and how much of the water within their reach it may use. */
  water: readonly [small: number, grown: number, root: number, share: number]
}
/** Small vegetables without a row of their own at FAO, with the roots of a lettuce. */
const SMALL = [0.7, 1.05, 0.3, 0.3] as const
export const CROPS: Record<string, Crop> = {
  "Solanum lycopersicum": { family: "nightshade", start: "bed", tender: true, bed: [-7, -4], out: [1, 9], days: [65, 80], from: "out", water: [0.6, 1.15, 0.7, 0.4] },
  "Capsicum annuum": { family: "nightshade", start: "bed", tender: true, bed: [-8, -6], out: [2, 13], days: [60, 75], from: "out", water: [0.6, 1.05, 0.5, 0.3] },
  "Solanum melongena": { family: "nightshade", start: "bed", tender: true, bed: [-8, -5], out: [2, 13], days: [60, 80], from: "out", water: [0.6, 1.05, 0.7, 0.45] },
  "Solanum tuberosum": { family: "nightshade", start: "set", out: [-2, 4], days: [90, 125], from: "sow", water: [0.5, 1.15, 0.4, 0.35] },
  "Cucurbita pepo": { family: "gourd", start: "straight", tender: true, out: [2, 9], until: -17, days: [50, 60], from: "sow", water: [0.5, 0.95, 0.6, 0.5] },
  "Cucurbita maxima": { family: "gourd", start: "straight", tender: true, out: [2, 10], days: [90, 120], from: "sow", water: [0.5, 1, 1, 0.35] },
  "Cucumis sativus": { family: "gourd", start: "straight", tender: true, out: [1, 9], until: -15, days: [50, 60], from: "sow", water: [0.6, 1, 0.7, 0.5] },
  "Cucumis melo": { family: "gourd", start: "bed", tender: true, bed: [-2, -1], out: [2, 10], days: [75, 85], from: "sow", water: [0.5, 1.05, 0.8, 0.4] },
  "Citrullus lanatus": { family: "gourd", start: "straight", tender: true, out: [2, 12], days: [80, 100], from: "sow", water: [0.4, 1, 0.8, 0.4] },
  "Phaseolus vulgaris": { family: "legume", start: "straight", tender: true, out: [0, 7], until: -14, days: [50, 60], from: "sow", water: [0.5, 1.05, 0.5, 0.45] },
  "Lathyrus oleraceus": { family: "legume", start: "straight", out: [-6, -3], days: [60, 80], from: "sow", water: [0.5, 1.15, 0.6, 0.35] },
  "Vicia faba": { family: "legume", start: "straight", out: [-5, -1], days: [70, 100], from: "sow", water: [0.5, 1.15, 0.5, 0.45] },
  "Lactuca sativa": { family: "daisy", start: "bed", bed: [-9, -7], out: [-4, 3], autumn: [-10, -4], days: [40, 70], from: "sow", water: [0.7, 1, 0.3, 0.3] },
  "Cichorium intybus": { family: "daisy", start: "bed", bed: [-6, -5], out: [0, 2], autumn: [-9, -7], days: [60, 90], from: "sow", water: SMALL },
  "Cichorium endivia": { family: "daisy", start: "straight", out: [-3, -1], autumn: [-17, -13], days: [52, 95], from: "sow", water: SMALL },
  "Spinacia oleracea": { family: "beet", start: "straight", out: [-6, -1], autumn: [-12, -7], days: [40, 60], from: "sow", water: [0.7, 1, 0.3, 0.2] },
  "Beta vulgaris": { family: "beet", start: "straight", out: [-4, 14], autumn: [-11, -6], days: [50, 60], from: "sow", water: [0.5, 1.05, 0.6, 0.5] },
  "Eruca vesicaria": { family: "cabbage", start: "straight", out: [-4, 7], autumn: [-12, -4], days: [21, 40], from: "sow", water: SMALL },
  "Brassica oleracea": { family: "cabbage", start: "bed", bed: [-10, -8], out: [-4, 2], autumn: [-15, -10], days: [60, 90], from: "out", water: [0.7, 1.05, 0.5, 0.45] },
  "Brassica oleracea var. italica": { family: "cabbage", start: "bed", bed: [-10, -8], out: [-4, 2], autumn: [-14, -11], days: [60, 80], from: "out", water: [0.7, 1.05, 0.4, 0.45] },
  "Brassica oleracea var. botrytis": { family: "cabbage", start: "bed", bed: [-10, -8], out: [-4, -1], autumn: [-17, -12], days: [50, 80], from: "out", water: [0.7, 1.05, 0.4, 0.45] },
  "Brassica oleracea var. gongylodes": { family: "cabbage", start: "straight", out: [-4, 2], autumn: [-16, -10], days: [45, 60], from: "sow", water: SMALL },
  "Raphanus sativus": { family: "cabbage", start: "straight", out: [-4, 2], autumn: [-9, -3], days: [25, 30], from: "sow", water: [0.7, 0.9, 0.3, 0.3] },
  "Daucus carota": { family: "carrot", start: "straight", out: [-4, 7], autumn: [-19, -12], days: [60, 80], from: "sow", water: [0.7, 1.05, 0.5, 0.35] },
  "Apium graveolens": { family: "carrot", start: "bed", bed: [-12, -10], out: [0, 4], days: [125, 125], from: "sow", water: [0.7, 1.05, 0.3, 0.2] },
  "Petroselinum crispum": { family: "carrot", start: "straight", out: [-3, 1], days: [60, 75], from: "sow", water: SMALL },
  "Coriandrum sativum": { family: "carrot", start: "straight", out: [0, 8], days: [60, 60], from: "sow", water: SMALL },
  "Anethum graveolens": { family: "carrot", start: "straight", out: [2, 8], days: [42, 56], from: "sow", water: SMALL },
  "Allium cepa": { family: "onion", start: "bed", bed: [-14, -12], out: [-4, 2], days: [100, 120], from: "sow", water: [0.7, 1.05, 0.3, 0.3] },
  "Allium sativum": { family: "onion", start: "set", out: [-4, 0], autumn: [-3, 1], days: [250, 270], from: "sow", winter: true, water: [0.7, 1, 0.3, 0.3] },
  "Allium porrum": { family: "onion", start: "bed", bed: [-14, -12], out: [-4, 0], autumn: [-26, -16], days: [70, 120], from: "out", water: [0.7, 1.05, 0.3, 0.3] },
  "Zea mays": { family: "grass", start: "straight", tender: true, out: [0, 13], days: [80, 95], from: "sow", water: [0.3, 1.15, 0.8, 0.5] },
  "Ocimum basilicum": { family: "mint", start: "bed", tender: true, bed: [-6, -4], out: [2, 10], days: [42, 42], from: "sow", water: SMALL },
}
const typeOf = (name: string) => COMMON[name as keyof typeof COMMON]?.type
/** Its own row, or that of a plant of the same genus and type. */
export function cropOf({ species, type }: Pick<Plant, "species" | "type">): Crop | undefined {
  if (!species) return
  if (Object.hasOwn(CROPS, species)) return CROPS[species]
  if (Object.hasOwn(COMMON, species)) return
  const genus = `${species.split(" ")[0]} `, near = Object.keys(CROPS).find((name) => name.startsWith(genus) && typeOf(name) === type)
  return near === undefined ? undefined : CROPS[near]
}

/** A time to do it: into the seedbed, or into its place. Days since 1970, both included. */
export interface Window { how: "bed" | "out"; from: number; to: number }
/** Where it hardly ever freezes, half February and half December stand in; where nobody knows yet, Milano. In the south, half a year later. */
const NONE = { last: 46, first: 349 }, UNKNOWN = { last: 79, late: 93, first: 327 }
/** The windows still open or to come, the nearest first. */
export function windows(crop: Crop, home: Pick<Home, "lat" | "frost_last" | "frost_late" | "frost_first">, today: number): Window[] {
  const south = (home.lat ?? 45) < 0, turn = (day: number) => (south ? ((day + 181) % 365) + 1 : day)
  const pick = (is: number | null, none: number, unknown: number) => (typeof is !== "number" ? turn(unknown) : is === 0 ? turn(none) : is)
  const last = crop.tender ? pick(home.frost_late, NONE.last, UNKNOWN.late) : pick(home.frost_last, NONE.last, UNKNOWN.last), first = pick(home.frost_first, NONE.first, UNKNOWN.first)
  const year = new Date(today * DAY).getUTCFullYear(), out: Window[] = []
  for (let y = year - 1; y <= year + 1; y++) {
    const begins = dayNumber(`${y}-01-01`) - 1, spring = begins + last
    // the autumn that follows this spring: in the south it is in the next year
    const autumn = begins + first + (first < last ? 365 : 0), at = (from: number, [a, b]: Weeks) => ({ from: from + a * 7, to: from + b * 7 })
    if (crop.bed) out.push({ how: "bed", ...at(spring, crop.bed) })
    const one: Window = { how: "out", ...at(spring, crop.out) }
    if (crop.until !== undefined) one.to = Math.max(one.to, autumn + crop.until * 7)
    out.push(one)
    if (!crop.autumn) continue
    const two = at(autumn, crop.autumn)
    // where the summer is short, the second time runs into the first
    if (two.from <= one.to) one.to = Math.max(one.to, two.to)
    else out.push({ how: "out", ...two })
  }
  return out.filter((w) => w.to >= today).sort((a, b) => a.from - b.from)
}

/** Days that a seedling stays in the seedbed at least, and those after which it does not wait for the next good time: ours. A seed sown when it should be waits up to 84. */
const YOUNG = 21, OLD = 90
/** From which day on a seedling can go to its place. It does not pass: who was not planted out in time still wants to be. */
export function outFrom(crop: Crop, home: Parameters<typeof windows>[1], sown: number): number {
  const ready = sown + YOUNG, next = windows(crop, home, ready).find((w) => w.how === "out")
  return next && next.from > ready && next.from - sown <= OLD ? next.from : ready
}

export interface Stage {
  /** In the seedbed, just come up or planted out, growing, in flower, its root or bulb swelling, ready. */
  step: "bed" | "new" | "grows" | "flower" | "swell" | "ready"
  sown?: number; planted?: number
  /** The first day on which it is likely to be ready. */
  ripe?: number
  /** How often it was picked, and the last time. */
  picked: number; last?: number
}
/** Days by which seedlings from a shop are ahead of a seed, and those a seed put straight into the ground needs to catch up with a seedling: ours, from the ages at which seedlings are planted out. */
const AHEAD = 35, BEHIND = 42
/** Evaporation of a day, in mm, from which on the cold does not slow anything: ours. */
const GROWS = 2, MM = 3.5
interface Life { crop: Crop; sown?: number; planted?: number; /** The day its days are counted from, those it was ahead by then, and those it needs. */ start: number; ahead: number; need: number; bed: boolean; picked: number[]; pace: (day: number) => number }
function lifeOf(plant: Plant, answers: readonly Answer[], place: Place | undefined, sky: Sky): Life | undefined {
  const crop = cropOf(plant)
  if (!crop) return
  let sown: number | undefined, planted: number | undefined
  const picked: number[] = []
  for (const a of answers) {
    if (a.undone) continue
    const day = sky.clock.day(a.at)
    if (a.kind === "sown") sown = Math.max(sown ?? day, day)
    if (a.kind === "planted") planted = Math.max(planted ?? day, day)
    if (a.kind === "harvested") picked.push(day)
  }
  // planted out before it was sown: one of the two dates is wrong, and the later one is safer
  if (sown !== undefined && planted !== undefined && planted < sown) planted = undefined
  const bed = crop.start === "bed" && plant.pot === "small" && planted === undefined && sown !== undefined, out = outside(place)
  const days = (crop.days[0] + crop.days[1]) / 2, start = crop.from === "sow" ? sown ?? planted : planted ?? sown
  if (start === undefined && !picked.length) return
  const straight = crop.from === "out" && planted === undefined, bought = crop.from === "sow" && crop.start !== "set" && sown === undefined
  return {
    crop, start: start ?? Math.min(...picked), ahead: bought ? Math.min(AHEAD, days * 0.6) : 0, need: days + (straight ? BEHIND : 0), bed, picked: picked.filter((d) => start === undefined || d >= start).sort((a, b) => a - b),
    ...(sown !== undefined && { sown }), ...(planted !== undefined && { planted }),
    pace: (day) => (out && !crop.winter ? Math.min(1, (sky.typical(day, true) * MM) / GROWS) : 1),
  }
}
/** How many of its days it has behind it at the end of a day before `day`. */
function grown(life: Life, day: number): number { let sum = life.ahead; for (let d = life.start; d < day; d++) sum += life.pace(d); return sum }

/** `pace`: how long this crop takes here, against its source. */
export function stageOf(plant: Plant, answers: readonly Answer[], place: Place | undefined, sky: Sky, today: number, pace = 1): Stage | undefined {
  const life = lifeOf(plant, answers, place, sky)
  if (!life) return
  const { sown, planted, picked } = life, dates = { ...(sown !== undefined && { sown }), ...(planted !== undefined && { planted }), picked: picked.length, ...(picked.length && { last: picked.at(-1)! }) }
  if (sown === undefined && planted === undefined) return { step: "ready", ...dates }
  if (life.bed) return { step: "bed", ...dates }
  const need = life.need * pace
  let ripe = life.start, sum = life.ahead
  while (sum < need && ripe < life.start + 700) sum += life.pace(ripe++)
  if (picked.length || today >= ripe) return { step: "ready", ripe, ...dates }
  const part = grown(life, today) / need, type = plant.type ?? typeOf(plant.species!)
  const step = today - (planted ?? sown!) < 10 ? "new" : part < 0.55 ? "grows" : type === "fruitveg" ? "flower" : type === "rootveg" ? "swell" : "grows"
  return { step, ripe, ...dates }
}

/** How long it took until it was first picked, against its source; undefined when it was not, or nobody wrote when it began. */
export function took(plant: Plant, answers: readonly Answer[], place: Place | undefined, sky: Sky): number | undefined {
  const life = lifeOf(plant, answers, place, sky)
  return life?.picked.length && (life.sown ?? life.planted) !== undefined ? grown(life, life.picked[0]!) / life.need : undefined
}
/** From how long it took the last times, with the source counting as one of them. */
export function paceOf(before: readonly number[]): number {
  const last = before.slice(-3).map((p) => Math.max(0.6, Math.min(1.6, p)))
  return last.reduce((a, b) => a + b, 1) / (last.length + 1)
}

/** Water that ten centimetres of soil hold for the roots, in mm, by FAO: the middle of each range. */
const HOLDS = { sand: 8, loam: 15.5, clay: 16 }
/** A raised bed is only so deep, a seed drinks from the top of the soil, and nobody pours more than this at once: metres and mm, ours. */
const RAISED = 0.3, SEED = 0.1, POURED = 25
/** Typical days a crop in the ground can wait for water at its age of that moment; undefined when it is no crop, stands in a pot, or has no date. */
export function thirst(plant: Plant, answers: readonly Answer[], place: Place | undefined, sky: Sky): ((at: number) => number) | undefined {
  if (!place || !outside(place) || (plant.pot !== "ground" && plant.pot !== "bed")) return
  const life = lifeOf(plant, answers, place, sky)
  if (!life) return
  const [small, full, deep, share] = life.crop.water, root = plant.pot === "bed" ? Math.min(RAISED, deep) : deep, inSoil = life.planted ?? life.start
  return (at) => {
    const day = sky.clock.day(at), part = grown(life, day) / life.need, rooted = Math.max(0, Math.min(1, (day - inSoil) / (life.need / 2)))
    const drinks = small + (full - small) * Math.max(0, Math.min(1, (part - 0.15) / 0.35)), reach = SEED + (root - SEED) * rooted
    return Math.min(POURED, share * HOLDS[place.soil ?? "loam"] * reach * 10) / (drinks * MM)
  }
}

/** Years after which a family may come back to the same soil. */
const YEARS = 3
/** The crops of the past that grew in this soil too short a time ago. Pots get new soil. */
export const clashes = (crop: Crop, past: readonly Plant[], now: number): Plant[] =>
  past.filter((p) => p.ended && p.pot === "ground" && now - p.ended < YEARS * 365 * DAY && cropOf(p)?.family === crop.family)
