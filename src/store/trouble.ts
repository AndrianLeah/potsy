// The troubles of each plant: which are still open, what is to be done for them today, and what is noted. How a cause is found is in diagnose.ts, loaded when someone asks.
import { computed } from "vue"
import { largerPot, potBefore, smallerPot } from "../../shared/repot.ts"
import { type Tags, tagsOf } from "../../shared/tags.ts"
import { askOn, type Case, type Cause, cases, FORGET, type Next, nextOf, type Step, type StepKey, stepNote, timesOf } from "../../shared/trouble.ts"
import type { Answer, Change, Plant } from "../../shared/types.ts"
import type { IconName } from "../parts/icons.ts"
import { bare, inside } from "../when.ts"
import { lang, t, troubles } from "../words/index.ts"
import { type Done, say } from "./done.ts"
import { feedSince } from "./feed.ts"
import { answers, home, placeOf, plants, sky, when } from "./home.ts"
import { repotted } from "./repot.ts"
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

/** What it is and where it stands: a cure for a pot in a room is none for a rose in the garden. */
export const tagsFor = (p: Plant): Tags => tagsOf(p, placeOf(p), home.value?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone)
/** The day a step is for. Feed waits for the months in which the plant grows. */
export const dayFor = (plant: Plant, is: Case, step?: Step): number => { const day = dayOf(is.at) + (step?.day ?? 0); return is.cause === "feed" ? feedSince(plant, day) : day }
export const nextFor = (plant: Plant, is: Case): Next | undefined => nextOf(is, tagsFor(plant), dayOf)
/** When to ask whether it is better. */
export const askFor = (plant: Plant, is: Case): number => askOn(is, tagsFor(plant), dayOf, dayFor(plant, is))

/** `next`: the step of today; none when it is time to ask whether it is better. */
export interface Due { plant: Plant; is: Case; next?: Next }
export const due = computed(() => plants.value.flatMap((plant) => casesOf(plant.id).flatMap((is): Due[] => {
  if (askFor(plant, is) <= today.value) return [{ plant, is }]
  const next = nextFor(plant, is)
  return next && next.day <= today.value ? [{ plant, is, next }] : []
})))

/** What it is called once it is being treated: no longer with a question mark. */
export const nameOf = (cause: Cause): string => troubles.value!.causes[cause][0].replace(/\s*[?？]$/, "")
/** "Spider mites, from 12 December". */
export const sinceText = (is: Case): string => t.pair(nameOf(is.cause), t.since(when.date(dayOf(is.at))))
/** What comes next, for the plant's page: the next step with how often it was done, or when the app will ask. */
export function nextText(plant: Plant, is: Case): string {
  const w = troubles.value!, next = nextFor(plant, is), ask = askFor(plant, is), on = (day: number) => when.on(Math.max(day, today.value), today.value)[0]
  if (!next || ask <= today.value) return bare(t.feedFor(w.askBetter, on(ask)))
  const all = next.step.times, n = timesOf(is, next.step, dayOf)
  return all && n ? t.pair(w.nextOn(on(next.day)), inside(lang, w.doneOf(n, all))) : w.nextOn(on(next.day))
}

const ICONS: Partial<Record<IconName, string>> = {
  drop: "nowater soak sooner lesswater flush drytop soilonly steady pebbles", rain: "rain rinse weather early drain", pot: "saucer bigger smaller newsoil limefree crust scrape mulch", cut: "yellowed roots cutdead cutroots cutting cutworst offleaves lowleaves offfruit cutshoots haulm thin tools pullup",
  today: "shade harden closer sunnier noon morning", cold: "cool cover", room: "apart warm heater stay", feed: "feed less potash", insect: "paper neighbours pick torch grubs soapy bees net hiding", bin: "bin fallen rake", basket: "sound harvest", month: "rotate",
}
export const iconOf = (step: StepKey): IconName => (Object.keys(ICONS) as IconName[]).find((i) => ICONS[i]!.split(" ").includes(step)) ?? "leaf"
/** Some steps are water, feed or a new pot: the rest of the app has to know, or it asks for them again. */
function also(plant: Plant, step: StepKey, at: number): Pick<Done, "is" | "back"> {
  const one = (kind: Answer["kind"]) => { const [is, back] = say(plant.id, kind, undefined, at); return { is: [is], back: [back] } }
  switch (step) {
    case "feed": return one("fed")
    case "soak": return one("watered")
    // whether it was dry before nobody looked
    case "flush": return one("all")
    case "newsoil": case "limefree": return repotted(plant, plant.pot, at)
    case "bigger": return repotted(plant, largerPot(plant.pot), at)
    case "smaller": return repotted(plant, smallerPot(plant.pot), at)
    default: return { is: [], back: [] }
  }
}
/** A step is done: once, or once more. */
export function stepDone(plant: Plant, is: Case, step: Step): Done {
  const at = Date.now(), [now, back] = say(plant.id, "cured", stepNote(is.cause, step.do), at), more = also(plant, step.do, at)
  return { key: `${plant.id} ${is.cause}`, icon: iconOf(step.do), text: bare(t.feedFor(plant.name, inside(lang, troubles.value!.steps[step.do][0]))), is: [now, ...more.is], back: [back, ...more.back] }
}
/** It was not done after all, nor what was noted with it at the same moment. */
export function stepUndone(plant: Plant, is: Case, step: Step): Change[] {
  const last = is.done[step.do]?.at(-1)
  return (answers.value.get(plant.id) ?? []).filter((a) => a.at === last?.at).flatMap((a): Change[] => {
    const pot = potBefore(a)
    return [{ table: "answer", id: a.id, set: { undone: 1 } }, ...(pot && pot !== plant.pot ? [{ table: "plant" as const, id: plant.id, set: { pot } }] : [])]
  })
}
/** The address where it goes on with the next cause, after one that did not help. */
export const elseQuery = (is: Case): Record<string, string> => ({ see: is.seen.join("."), ...(is.said.length && { said: is.said.join(".") }), not: is.cause })
/** Who wants to know of a beetle that is under official control: in Italy the services of the regions, elsewhere the list of the offices of each country. */
export const REPORT = lang === "it" ? "https://www.protezionedellepiante.it/servizi-fitosanitari-regionali/" : "https://www.eppo.int/ABOUT_EPPO/eppo_members"
