// When to feed each plant, from what was answered of it.
import { computed } from "vue"
import { feedDay, feedingOf, type Last, meant } from "../../shared/feed.ts"
import type { Answer, Change, Plant } from "../../shared/types.ts"
import { bare, listed, said } from "../when.ts"
import { lang, t } from "../words/index.ts"
import { answers, home, plants, sky } from "./home.ts"
import { list, today } from "./today.ts"

/** The latest of each kind, and the first of all; they come with the latest first. */
function lastOf(list: readonly Answer[]): Last {
  const out: Last = { first: list.at(-1)?.at }
  for (const a of list) out[meant(a)] ??= a.at
  return out
}
/** The day from which to feed it: today, or one to come. */
export const feedOn = (plant: Plant): number | undefined => feedDay(plant, lastOf(answers.value.get(plant.id) ?? []), home.value?.lat ?? null, sky.value.clock.day, today.value)
/** Those of today's list whose time it is: they get it with the water, so never on its own day. What was found moist gets neither. */
const hungry = computed(() => list.value.flatMap((g) => g.looks).filter((l) => l.said?.kind !== "moist" && feedOn(l.plant) === today.value))
export const toFeed = computed(() => hungry.value.map((l) => l.plant))
/** One tap means those that had their water: the others may still be found moist. When none is noted yet, all of them. */
export const feedNow = (): Change[] => { const wet = hungry.value.filter((l) => l.said), at = Date.now(); return (wet.length ? wet : hungry.value).map((l) => fed(l.plant.id, at)) }

export const lastFed = (plant: string): Answer | undefined => answers.value.get(plant)?.find((a) => a.kind === "fed")
/** Fed today, by whoever: it can be taken back until midnight. */
export const fedToday = (plant: string): Answer | undefined => { const last = lastFed(plant); return last && sky.value.clock.day(last.at) === today.value ? last : undefined }
/** What the last tap of today noted: all of it at one moment. */
export const justFed = computed(() => {
  const all = plants.value.flatMap((plant) => { const is = fedToday(plant.id); return is ? [{ plant, is }] : [] }), at = Math.max(...all.map((f) => f.is.at))
  return all.filter((f) => f.is.at === at)
})
export const unfed = (...ids: string[]): Change[] => ids.map((id) => ({ table: "answer", id, set: { undone: 1 } }))

/** "Feed for leafy houseplants: Basil and mint. Orchid feed: Vanda". All of them: nothing else says which. */
export function feedsText(plants: readonly Plant[]): string {
  const by = new Map<string, string[]>()
  for (const p of plants) { const is = feedingOf(p); if (typeof is === "object") by.set(is.food, [...(by.get(is.food) ?? []), p.name]) }
  return bare(said(...[...by].map(([food, names]) => t.feedFor(t.foods[food as keyof typeof t.foods], listed(lang, names, t.count.more, names.length)))))
}
export const fed = (plant: string, at = Date.now()): Change => ({ table: "answer", id: crypto.randomUUID(), add: true, set: { plant, kind: "fed", at } })
