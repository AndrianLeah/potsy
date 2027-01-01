// "Something wrong?", the part that is always there: what was noted of each trouble, which are still open, what did not help, and the next step of each cure.
// How a cause is found is in diagnose.ts, loaded only when someone asks. Where each comes from: docs/research/trouble.md and garden-trouble.md.
import { fits, type Tags, type Where } from "./tags.ts"
import type { Answer } from "./types.ts"

/** After so many days nobody remembers whether it helped. */
export const FORGET = 60

/** What someone sees, by the part of the plant. No word is also one of the answers in diagnose.ts: a note is one list of both. */
export const SIGNS = {
  leaves: ["yellow", "tips", "spots", "limp", "fall", "curl", "wrinkled", "sticky", "holes", "faded", "mines"],
  fruit: ["fruitspots", "endrot", "split", "nofruit"],
  stem: ["stem", "lanky", "crust", "mould", "slow", "streaks"],
  bloom: ["buds", "nobloom", "blossoms", "bolts"],
  insects: ["gnats", "white", "cotton", "bumps", "webs", "shoots", "cater", "slugs", "beetle"],
} as const
export type Part = keyof typeof SIGNS
export type Sign = (typeof SIGNS)[Part][number]
const ALL: readonly string[] = Object.values(SIGNS).flat()
export const isSign = (word: string): word is Sign => ALL.includes(word)

interface Is { do: string; /** Days after the start. */ day?: number; /** Again after so many days, so many times in all. */ every?: number; times?: number; /** Only to be read: there is nothing to tick. */ read?: true; /** Only for some plants, or where they stand. */ for?: Where }
interface Cured { steps: readonly Is[]; /** Nothing is wrong: it is only said. */ fine?: true; /** It cannot wait. */ fast?: true; /** An office wants to know of it. */ report?: true; /** When it is better to give up. */ quit?: "pest" | "rot" | "blight"; /** Days until the app asks whether it helped. */ ask?: number }
const read = <K extends string>(key: K) => ({ do: key, read: true }) as const, once = <K extends string>(key: K) => ({ do: key }) as const, only = <K extends string>(where: Where, key: K) => ({ do: key, for: where }) as const
const pot = <K extends string>(key: K) => only({ must: "pot" }, key), ground = <K extends string>(key: K) => only({ must: "ground" }, key), room = <K extends string>(key: K) => only({ must: "in" }, key), open = <K extends string>(key: K) => only({ must: "out" }, key)
/** Four times, a week apart: the sources say so of sprays, of water alone they say nothing. */
const weekly = <K extends string>(key: K) => ({ do: key, every: 7, times: 4 }) as const
const soil = read("soilonly"), off = once("offleaves"), others = once("neighbours"), apart = pot("apart"), worst = once("cutworst"), paper = read("paper"), dry = read("nowater"), steady = read("steady")

/** Each cause with the steps of its cure. */
const CURED = {
  age: { steps: [], fine: true },
  wet: { steps: [dry, pot("saucer"), once("yellowed"), { do: "roots", day: 7, for: { must: "pot" } }] },
  dry: { steps: [once("soak"), read("sooner")] },
  light: { steps: [room("closer"), open("sunnier"), room("dust")] },
  sun: { steps: [pot("shade"), ground("noon"), { do: "harden", read: true, for: { must: "pot sunny" } }] },
  cold: { steps: [room("warm"), open("cover"), { do: "cutdead", day: 7 }] },
  heat: { steps: [once("noon"), { do: "morning", day: 1 }] },
  air: { steps: [once("heater"), once("pebbles")] },
  draught: { steps: [room("warm")] },
  lime: { steps: [read("rain"), only({ must: "pot limy" }, "limefree")] },
  fluor: { steps: [read("rain")] },
  feed: { steps: [once("feed")] },
  salt: { steps: [once("crust"), once("flush"), read("less")] },
  pot: { steps: [once("bigger")] },
  bigpot: { steps: [once("smaller"), dry] },
  moved: { steps: [read("stay")], ask: 21 },
  rest: { steps: [], fine: true },
  splash: { steps: [soil] },
  // not everything grows again from a piece of its stem
  rot: { steps: [pot("cutroots"), pot("newsoil"), dry, ground("drain"), { do: "cutting", read: true, for: { not: "orchid palm fern bulb veg" } }], quit: "rot", ask: 21 },
  topmould: { steps: [once("scrape"), read("drytop"), once("airy")] },
  fungus: { steps: [off, soil, once("airy"), apart, others] },
  bacteria: { steps: [off, soil, once("airy"), apart, read("tools"), others] },
  greymould: { steps: [off, once("airy"), soil] },
  mildew: { steps: [off, once("airy"), soil, others] },
  oedema: { steps: [read("leave"), read("lesswater"), room("closer")] },
  virus: { steps: [once("bin"), read("tools"), others] },
  coolrest: { steps: [read("cool")], ask: 42 },
  gnats: { steps: [read("drytop"), pot("saucer"), once("fallen")], ask: 28 },
  whitefly: { steps: [apart, weekly("rinse"), worst, others], quit: "pest" },
  mealybugs: { steps: [apart, weekly("wipe"), worst, others], quit: "pest" },
  scale: { steps: [apart, weekly("wipe"), worst, others], quit: "pest" },
  mites: { steps: [apart, weekly("rinse"), worst, paper, others], quit: "pest" },
  thrips: { steps: [apart, weekly("rinse"), worst, paper, others], quit: "pest" },
  aphids: { steps: [apart, weekly("rinse"), worst, others], quit: "pest" },
  rootbugs: { steps: [apart, once("cutting"), once("bin"), others] },
  // the garden
  lateblight: { steps: [off, only({ must: "tomato" }, "sound"), only({ must: "potato" }, "haulm"), read("rotate"), others], fast: true, quit: "blight" },
  earlyblight: { steps: [off, once("lowleaves"), soil, once("mulch")] },
  endrot: { steps: [once("offfruit"), steady, once("mulch"), read("less")] },
  splitting: { steps: [steady, once("mulch"), read("early")] },
  scald: { steps: [once("offfruit"), read("keep")] },
  setfail: { steps: [once("noon"), steady, read("weather")] },
  pollen: { steps: [once("bees")] },
  leafroll: { steps: [], fine: true },
  silver: { steps: [], fine: true },
  miner: { steps: [off, once("offfruit"), once("net"), others] },
  citrusminer: { steps: [], fine: true },
  downy: { steps: [off, soil, once("airy"), others] },
  slugs: { steps: [once("torch"), once("hiding"), soil] },
  fleabeetle: { steps: [once("net")] },
  cater: { steps: [weekly("pick"), ground("net")] },
  clubroot: { steps: [once("pullup"), read("tools"), read("rotate")] },
  blackspot: { steps: [off, once("rake"), soil] },
  rust: { steps: [off, once("rake"), once("airy"), others] },
  sawfly: { steps: [once("pick"), once("rinse")] },
  boxmoth: { steps: [weekly("pick"), others] },
  boxblight: { steps: [once("cutshoots"), once("rake"), soil, read("tools"), others] },
  bronze: { steps: [once("bin"), others] },
  weevil: { steps: [once("torch"), pot("grubs"), others] },
  peacock: { steps: [once("rake"), once("thin")] },
  japan: { steps: [once("soapy")], report: true },
  beetles: { steps: [once("soapy")] },
  rosemary: { steps: [once("pick")] },
  bolt: { steps: [once("harvest"), steady] },
  magnesium: { steps: [read("potash")] },
  fusarium: { steps: [once("pullup"), read("rotate")] },
} as const satisfies Record<string, Cured>
export type Cause = keyof typeof CURED
export type StepKey = (typeof CURED)[Cause]["steps"][number]["do"]
export type Quit = NonNullable<Cured["quit"]>
export interface Step extends Is { do: StepKey }
export const CURES = CURED as Record<Cause, Omit<Cured, "steps"> & { steps: readonly Step[] }>
export const CAUSES = Object.keys(CURES) as Cause[]
export const isCause = (word: string | null | undefined): word is Cause => word != null && Object.hasOwn(CURES, word)
/** What is to be done for this plant, where it stands. */
export const stepsOf = (cause: Cause, tags: Tags): readonly Step[] => CURES[cause].steps.filter((s) => fits(tags, s.for ?? {}))
/** When it is better to give up. Whoever takes a whole potato plant away has no potatoes: its stems are cut. */
export const quitOf = (cause: Cause, tags: Tags): Quit | undefined => { const { quit } = CURES[cause]; return quit === "blight" && tags.has("potato") ? undefined : quit }

/** What was seen and answered, and what it was taken for. */
export interface Told { id: string; seen: Sign[]; said: string[]; cause: Cause; at: number }
export interface Case extends Told { /** When each step was done. */ done: Partial<Record<StepKey, { id: string; at: number }[]>> }

/** At most sixteen words: those of the server. */
const SEEN = 12, SAID = 3
export const noteOf = (seen: readonly string[], said: readonly string[], cause: Cause): string => [...seen.slice(0, SEEN), ...said.slice(-SAID), cause].join(".")
export const stepNote = (cause: Cause, step: StepKey): string => `${cause}.${step}`
/** The words of the versions before 0.4, which knew one sign and one answer: "yellow.all.wet". */
const OLD: Record<string, string> = { dry: "drysoil", wet: "wetsoil", moist: "moistsoil", sun: "sunny", pale: "bleached", splash: "drops", soil: "gnats", dim: "gloomy", moved: "newplace", none: "nochanged" }
/** What a trouble was taken for. With a cause this version does not know: as if nothing had been said. */
export function toldOf(a: Pick<Answer, "id" | "kind" | "note" | "at">): Told | undefined {
  const words = a.kind === "trouble" ? (a.note ?? "").split(".") : [], cause = words.pop()
  if (!isCause(cause) || !words.length) return
  const now = words.map((w) => (w === "none" && words[0] === "tips" ? "nonear" : OLD[w] ?? w))
  return { id: a.id, seen: now.filter(isSign), said: now.filter((w) => !isSign(w) && w !== "insects"), cause, at: a.at }
}

/** An answer, as far as it says something about a trouble. */
type Said = Pick<Answer, "id" | "kind" | "note" | "at" | "undone">
type Lean = -1 | 0 | 1
/** What these two are about is in the watering: the pot is asked about later, or sooner. */
const LEANS: Partial<Record<Cause, Lean>> = { wet: 1, rot: 1, dry: -1 }
const share = (a: readonly string[], b: readonly string[]) => a.some((s) => b.includes(s))
/** The answers about troubles, one after the other. */
function walk(answers: readonly Said[]): { open: Case[]; failed: Told[]; lean: Lean } {
  const open: Case[] = []
  let failed: Told[] = [], lean: Lean = 0
  for (const a of answers.filter((a) => !a.undone && (a.kind === "trouble" || a.kind === "better" || a.kind === "same" || a.kind === "cured")).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) {
    if (a.kind === "trouble") {
      const is = toldOf(a), before = open.findIndex((c) => c.cause === is?.cause)
      // the versions before also noted that nothing is wrong
      if (!is || CURES[is.cause].fine) continue
      // two phones may say the same: what was done for it stays done
      const [was] = before >= 0 ? open.splice(before, 1) : []
      open.push({ ...is, done: was?.done ?? {} })
      lean = LEANS[is.cause] ?? lean
      continue
    }
    const [about, step] = (a.note ?? "").split(".")
    if (a.kind === "cured") {
      const is = open.find((c) => c.cause === about)
      if (is && CURES[is.cause].steps.some((s) => s.do === step)) (is.done[step as StepKey] ??= []).push({ id: a.id, at: a.at })
      continue
    }
    // the versions before did not say which: it was the last one
    const n = about ? open.findIndex((c) => c.cause === about) : open.length - 1, [is] = n < 0 ? [] : open.splice(n, 1)
    if (!is) continue
    if (a.kind === "better") failed = failed.filter((f) => !share(f.seen, is.seen))
    else { failed.push(is); if (LEANS[is.cause]) lean = open.reduce<Lean>((n, c) => LEANS[c.cause] ?? n, 0) }
  }
  return { open: open.reverse(), failed, lean }
}
/** The troubles nobody has said yet whether they are over, the last one first. */
export const cases = (answers: readonly Said[]): Case[] => walk(answers).open
/** The causes that did not help with one of these signs, since it last got better. */
export const ruled = (answers: readonly Answer[], seen: readonly string[]): Cause[] => [...new Set(walk(answers).failed.filter((f) => share(f.seen, seen)).map((f) => f.cause))]
/** Too much water: 1, wait longer with this pot. Too little: -1, less. Until someone says that it did not help. */
export const leans = (answers: readonly Answer[]): Lean => walk(answers).lean

/** The days that count: two people who do it on the same evening did it once. */
function counted(is: Case, step: Step, dayOf: (at: number) => number): number[] {
  const out: number[] = []
  for (const { at } of is.done[step.do] ?? []) { const day = dayOf(at); if (!out.length || day - out.at(-1)! >= (step.every ?? 1) / 2) out.push(day) }
  return out
}
export interface Next { step: Step; day: number; /** Which time it is, of `times`. */ nth: number }
/** The next step with a day of its own. What is done once, on the first day, is not asked again. */
export function nextOf(is: Case, tags: Tags, dayOf: (at: number) => number): Next | undefined {
  let next: Next | undefined
  for (const step of stepsOf(is.cause, tags)) {
    if (!step.day && !step.every) continue
    const days = counted(is, step, dayOf)
    if (days.length >= (step.times ?? 1)) continue
    const day = days.length ? days.at(-1)! + step.every! : dayOf(is.at) + (step.day ?? 0)
    if (!next || day < next.day) next = { step, day, nth: days.length + 1 }
  }
  return next
}
/** How often a step was done, and how often it is to be done. */
export const timesOf = (is: Case, step: Step, dayOf: (at: number) => number): number => counted(is, step, dayOf).length
/** Two weeks show whether it helped; what is done four times is asked about after the last, or after six weeks. */
const WAIT = 14, LONG = 42
export function askOn(is: Case, tags: Tags, dayOf: (at: number) => number, start = dayOf(is.at)): number {
  const again = stepsOf(is.cause, tags).find((s) => s.every)
  if (!again) return start + (CURES[is.cause].ask ?? WAIT)
  const days = counted(is, again, dayOf)
  return days.length >= again.times! ? days.at(-1)! + again.every! : start + LONG
}
