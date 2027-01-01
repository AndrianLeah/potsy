// The troubles of each plant: which are still open, what is to be done for them today, and what is noted. How a cause is found is in diagnose.ts, loaded when someone asks.
import { computed } from "vue"
import { askOn, type Case, type Cause, cases, FORGET, type Next, nextOf, type Step, type StepKey, stepNote, timesOf } from "../../shared/trouble.ts"
import type { Plant } from "../../shared/types.ts"
import type { IconName } from "../parts/icons.ts"
import { bare, inside } from "../when.ts"
import { lang, t, troubles } from "../words/index.ts"
import { type Done, say } from "./done.ts"
import { answers, plants, sky, when } from "./home.ts"
import { today } from "./today.ts"

export const dayOf = (at: number): number => sky.value.clock.day(at)
export const inPot = (p: Plant): boolean => p.pot !== "ground" && p.pot !== "bed"
/** Those in treatment, the last trouble first. */
const open = computed(() => new Map(plants.value.flatMap((p): [string, Case[]][] => {
  const all = cases(answers.value.get(p.id) ?? []).filter((c) => today.value - dayOf(c.at) < FORGET)
  return all.length ? [[p.id, all]] : []
})))
export const casesOf = (plant: string): readonly Case[] => open.value.get(plant) ?? []
export const anyOpen = (): boolean => open.value.size > 0

/** `next`: the step of today; none when it is time to ask whether it is better. */
export interface Due { plant: Plant; is: Case; next?: Next }
export const due = computed(() => plants.value.flatMap((plant) => casesOf(plant.id).flatMap((is): Due[] => {
  if (askOn(is, inPot(plant), dayOf) <= today.value) return [{ plant, is }]
  const next = nextOf(is, inPot(plant), dayOf)
  return next && next.day <= today.value ? [{ plant, is, next }] : []
})))

/** What it is called once it is being treated: no longer with a question mark. */
export const nameOf = (cause: Cause): string => troubles.value!.causes[cause][0].replace(/\s*[?？]$/, "")
/** "Spider mites, from 12 December". */
export const sinceText = (is: Case): string => t.pair(nameOf(is.cause), t.since(when.date(dayOf(is.at))))
/** What comes next, for the plant's page: the next step with how often it was done, or when the app will ask. */
export function nextText(plant: Plant, is: Case): string {
  const w = troubles.value!, next = nextOf(is, inPot(plant), dayOf), ask = askOn(is, inPot(plant), dayOf), on = (day: number) => when.on(Math.max(day, today.value), today.value)[0]
  if (!next || ask <= today.value) return bare(t.feedFor(w.askBetter, on(ask)))
  const all = next.step.times, n = timesOf(is, next.step, dayOf)
  return all && n ? t.pair(w.nextOn(on(next.day)), inside(lang, w.doneOf(n, all))) : w.nextOn(on(next.day))
}

const ICONS: Partial<Record<IconName, string>> = {
  drop: "nowater soak sooner lesswater flush drytop soilonly steady pebbles", rain: "rain rinse weather early", pot: "saucer bigger smaller newsoil limefree crust scrape mulch", cut: "yellowed roots cutdead cutroots cutting cutworst offleaves lowleaves offfruit cutshoots thin tools pullup",
  today: "shade harden closer noon morning", cold: "cool draught", room: "apart warm heater stay", feed: "feed less potash", insect: "paper neighbours pick torch grubs soapy bees net hiding", bin: "bin fallen rake", basket: "sound harvest", month: "rotate",
}
export const iconOf = (step: StepKey): IconName => (Object.keys(ICONS) as IconName[]).find((i) => ICONS[i]!.split(" ").includes(step)) ?? "leaf"
/** A step is done: once, or once more. */
export function stepDone(plant: Plant, is: Case, step: Step): Done {
  const [now, back] = say(plant.id, "cured", stepNote(is.cause, step.do))
  return { key: `${plant.id} ${is.cause}`, icon: iconOf(step.do), text: bare(t.feedFor(plant.name, inside(lang, troubles.value!.steps[step.do][0]))), is: [now], back: [back] }
}
/** The address where it goes on with the next cause, after one that did not help. */
export const elseQuery = (is: Case): Record<string, string> => ({ see: is.seen.join("."), ...(is.said.length && { said: is.said.join(".") }), not: is.cause })
/** Who wants to know of a beetle that is under official control: in Italy the services of the regions, elsewhere the list of the offices of each country. */
export const REPORT = lang === "it" ? "https://www.protezionedellepiante.it/servizi-fitosanitari-regionali/" : "https://www.eppo.int/ABOUT_EPPO/eppo_members"
