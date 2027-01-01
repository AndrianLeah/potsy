// The feed and the soil that all the plants together need this month, less what is already in the cupboard.
import { computed } from "vue"
import { feedingOf } from "../../shared/feed.ts"
import { type Mix, MIXES, mixOf } from "../../shared/jobs.ts"
import { FOODS, type Food } from "../../shared/common.ts"
import { isoDay } from "../../shared/day.ts"
import type { Change, Plant } from "../../shared/types.ts"
import { bare, listed } from "../when.ts"
import { lang, t } from "../words/index.ts"
import { feedOn } from "./feed.ts"
import { home, plants, when } from "./home.ts"
import { repotOf } from "./repot.ts"
import { today } from "./today.ts"

type Code = `feed.${Food}` | `soil.${Mix}`
export interface Item { code: Code; plants: Plant[]; /** When the first of them needs it. */ day: number }
const CODES: readonly Code[] = [...FOODS.map((f) => `feed.${f}` as const), ...MIXES.map((m) => `soil.${m}` as const)]
/** The list stands in "This month": what is needed only in a later one is not bought now. What is overdue still is. */
const thisMonth = (day: number): boolean => isoDay(day).slice(0, 7) <= isoDay(today.value).slice(0, 7)

const needed = computed(() => {
  const all = new Map<Code, Item>(), need = (code: Code, plant: Plant, day: number) => {
    const is = all.get(code)
    if (is) { is.plants.push(plant); is.day = Math.min(is.day, day) } else all.set(code, { code, plants: [plant], day })
  }
  for (const p of plants.value) {
    const feeding = feedingOf(p), fed = feedOn(p), pot = repotOf(p)
    if (typeof feeding === "object" && fed !== undefined && thisMonth(fed)) need(`feed.${feeding.food}`, p, fed)
    if (pot && thisMonth(pot.day)) for (const mix of mixOf(p)) need(`soil.${mix}`, p, pot.day)
  }
  return [...all.values()].sort((a, b) => a.day - b.day)
})
/** Only the codes this app knows: a newer one may have written others. */
export const have = computed(() => CODES.filter((c) => home.value?.have?.split(" ").includes(c)))
const missing = computed(() => needed.value.filter((i) => !have.value.includes(i.code)))
export const feeds = computed(() => missing.value.filter((i) => i.code.startsWith("feed."))), soils = computed(() => missing.value.filter((i) => i.code.startsWith("soil.")))
export const toBuy = computed(() => missing.value.length)

export const nameOf = (code: Code): string => { const [kind, what] = code.split(".") as ["feed" | "soil", string]; return kind === "feed" ? t.foods[what as Food] : t.mixes[what as Mix] }
/** "Ficus and Monstera, in 3 weeks"; nothing more when it is time. */
export function forWhom({ plants, day }: Item): string {
  const names = listed(lang, plants.map((p) => p.name), t.count.more)
  return day <= today.value ? names : t.pair(names, when.within(day, today.value))
}
/** What is still to buy, in one line. */
export const inShort = computed(() => (missing.value.length ? listed(lang, missing.value.map((i) => nameOf(i.code)), t.count.more) : t.shopping.nothing))
/** To send to whoever goes to the shop. */
export const letter = (): string => [t.shopping.title, "", ...missing.value.map((i) => `• ${bare(t.feedFor(nameOf(i.code), listed(lang, i.plants.map((p) => p.name), t.count.more)))}`)].join("\n")
export function keep(code: Code, there: boolean): Change {
  // what this app does not know stays as it is
  const now = (home.value?.have ?? "").split(" ").filter((c) => c && c !== code), all = there ? [...now, code] : now
  return { table: "home", id: "home", set: { have: all.join(" ") || null } }
}
