// What may be wrong with a plant, in words: what is known of it, and why each cause is suspected.
import { askOf, type Guess, isSkip, isThere, type Known, type Said, type Signs, signsOf } from "../../shared/diagnose.ts"
import { DAY } from "../../shared/day.ts"
import { type Cause, ruled, SIGNS, type Part, type Sign } from "../../shared/trouble.ts"
import type { Plant } from "../../shared/types.ts"
import { said } from "../when.ts"
import { t, troubles } from "../words/index.ts"
import { answers, home, now, placeOf, sky, when } from "./home.ts"
import { looks } from "./today.ts"
import { inPot, tagsFor } from "./trouble.ts"

/** What did not help so long ago may help now: ours. */
const SEASON = 120 * DAY
/** What was tried for one of these signs, and did not help. */
export const triedOf = (plant: Plant, seen: readonly Sign[]): Cause[] => ruled((answers.value.get(plant.id) ?? []).filter((a) => now.value - a.at < SEASON), seen)
/** `not`: what someone has just said it is not. What did not help is out, unless it is plainly there again. */
export const knownOf = (plant: Plant, seen: readonly Sign[], told: readonly Said[], not: readonly Cause[]): Known => ({
  tags: tagsFor(plant),
  signs: signsOf(plant, placeOf(plant), answers.value.get(plant.id) ?? [], looks.value.get(plant.id)!.soil, sky.value, home.value, now.value),
  not: [...triedOf(plant, seen).filter((c) => !isThere(c, seen, told)), ...not],
})

/** What is worked out for these days is "about 3 hours". */
const sunny = (hours: number): string => { const is = when.hours(Math.round(hours)); return Number.isInteger(hours) ? is : t.sunAbout(is) }
function clueText(clue: NonNullable<Guess["clue"]>, s: Signs): string {
  const w = troubles.value!.clues
  switch (clue) {
    case "moist": return w.moist(s.moist, s.looks)
    case "late": return w.late(s.late, s.waters)
    case "cold": return w.cold(when.degrees(s.cold!))
    case "hot": return w.hot(when.degrees(s.hot!))
    case "repotted": return w.repotted(when.ago(now.value - s.repotted! * DAY, now.value))
    case "dim": return w.dim(sunny(s.dim!))
    case "bright": return w.bright(sunny(s.bright!))
    case "rainy": return w.rainy(s.rainy!)
    default: return w[clue]
  }
}
/** "Leaves: yellow, falling. Soil: wet. The soil was still moist 4 times out of 5." */
export function whyText(guess: Guess, signs: Signs): string {
  const w = troubles.value!, one = (what: string, list: string[]) => t.feedFor(what, list.reduce(t.pair))
  const seen = (Object.entries(SIGNS) as [Part, readonly Sign[]][]).flatMap(([part, all]) => { const mine = guess.seen.filter((s) => all.includes(s)); return mine.length ? [one(w.parts[part], mine.map((s) => w.signs[s]))] : [] })
  // what someone cannot say is no reason
  const told = guess.said.flatMap((s) => (isSkip(s) ? [] : [one(w.asks[askOf(s)][2], [w.says[s]])]))
  return said(...seen, ...told, ...(guess.clue ? [clueText(guess.clue, signs)] : []))
}
/** The check that tells it from the others. In the ground there is no pot to lift. */
export const checkText = (cause: Cause, plant: Plant): string => { const w = troubles.value!; return !inPot(plant) && (cause === "wet" || cause === "dry") ? w.ground[cause] : w.causes[cause][1] }
