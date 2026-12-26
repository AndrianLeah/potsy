// When to feed each plant, from what was answered of it.
import { computed } from "vue"
import { feedDay, feedingOf, type Last } from "../../shared/feed.ts"
import type { Answer, Change, Plant } from "../../shared/types.ts"
import { bare, listed, said } from "../when.ts"
import { lang, t } from "../words/index.ts"
import { answers, home, sky } from "./home.ts"
import { list, today } from "./today.ts"

/** The latest of each kind, and the first of all; they come with the latest first. */
function lastOf(list: readonly Answer[]): Last {
  const out: Last = { first: list.at(-1)?.at }
  for (const a of list) out[a.kind] ??= a.at
  return out
}
/** The day from which to feed it: today, or one to come. */
export const feedOn = (plant: Plant): number | undefined => feedDay(plant, lastOf(answers.value.get(plant.id) ?? []), home.value?.lat ?? null, sky.value.clock.day, today.value)
/** Those of today's list whose time it is: they get it with the water, so never on its own day. What was found moist gets neither. */
export const toFeed = computed(() => list.value.flatMap((g) => g.looks).filter((l) => l.said?.kind !== "moist" && feedOn(l.plant) === today.value).map((l) => l.plant))

/** "Feed for leafy houseplants: Basil and mint. Orchid feed: Vanda". */
export function feedsText(plants: readonly Plant[]): string {
  const by = new Map<string, string[]>()
  for (const p of plants) { const is = feedingOf(p); if (typeof is === "object") by.set(is.food, [...(by.get(is.food) ?? []), p.name]) }
  return bare(said(...[...by].map(([food, names]) => t.feedFor(t.foods[food as keyof typeof t.foods], listed(lang, names, t.count.more)))))
}
export const fed = (plant: string, id: string = crypto.randomUUID()): Change => ({ table: "answer", id, add: true, set: { plant, kind: "fed", at: Date.now() } })
