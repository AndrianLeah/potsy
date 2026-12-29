// What someone saw on a plant, what it was taken for, and whether it got better.
import { computed } from "vue"
import { DAY } from "../../shared/day.ts"
import { causes, FORGET, type Guess, open, ruled, type Signs, signsOf, type Symptom, type Told } from "../../shared/trouble.ts"
import type { Change, Plant } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import { answers, home, now, placeOf, plants, sky, when } from "./home.ts"
import { looks } from "./today.ts"

export const openOf = (plant: string): Told | undefined => open(answers.value.get(plant) ?? [])
/** "Too much water, from 12 December". */
export const triedText = (is: Told): string => t.pair(t.causes[is.cause][0]!, t.since(when.date(sky.value.clock.day(is.at))))
export const signs = (plant: Plant): Signs => signsOf(plant, placeOf(plant), answers.value.get(plant.id) ?? [], looks.value.get(plant.id)!.soil, sky.value, home.value, now.value)
/** The likeliest first, without those that did not help and those that someone has just said it is not. */
export const guesses = (plant: Plant, symptom: Symptom, detail: string, not: readonly string[] = []): Guess[] => causes(symptom, detail, signs(plant), [...ruled(answers.value.get(plant.id) ?? [], symptom), ...not])
/** What is worked out for these days is "about 3 hours". */
const sunny = (hours: number): string => { const is = when.hours(Math.round(hours)); return Number.isInteger(hours) ? is : t.sunAbout(is) }
/** What speaks for it, in words. */
export function signText({ sign }: Guess, s: Signs): string {
  switch (sign) {
    case "moist": return t.signs.moist(s.moist, s.looks)
    case "late": return t.signs.late(s.late, s.waters)
    case "cold": return t.signs.cold(when.degrees(s.cold!))
    case "hot": return t.signs.hot(when.degrees(s.hot!))
    case "repotted": return t.signs.repotted(when.ago(now.value - s.repotted! * DAY, now.value))
    case "dim": return t.signs.dim(sunny(s.dim!))
    case "bright": return t.signs.bright(sunny(s.bright!))
    case undefined: return ""
    default: return t.signs[sign]
  }
}
/** Two weeks show whether it helped. */
const WAIT = 14
export const toAsk = computed(() => plants.value.flatMap((plant) => {
  const is = openOf(plant.id), days = is ? sky.value.clock.day(now.value) - sky.value.clock.day(is.at) : 0
  return is && days >= WAIT && days < FORGET ? [{ plant, is }] : []
}))
export const tell = (plant: string, kind: "trouble" | "better" | "same", note?: string): Change => ({ table: "answer", id: crypto.randomUUID(), add: true, set: { plant, kind, at: Date.now(), ...(note && { note }) } })
