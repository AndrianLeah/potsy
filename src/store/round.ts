// A short look under the leaves of all the plants every two weeks: insects go away more easily while they are few.
import { computed } from "vue"
import { dayNumber, isoDay } from "../../shared/day.ts"
import type { Change } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import type { Done } from "./done.ts"
import { answers, home, plants, sky } from "./home.ts"
import { today } from "./today.ts"

/** How long until the next look: ours. */
const ROUND = 14
/** Since when it is due, or when it will be. Before the first look it counts from the first thing noted of a plant that is still here. */
export const roundFrom = computed(() => {
  const first = plants.value.flatMap((p) => answers.value.get(p.id)?.at(-1)?.at ?? [])
  if (!first.length) return
  return (home.value?.looked ? dayNumber(home.value.looked) : sky.value.clock.day(Math.min(...first))) + ROUND
})
export const toLook = computed(() => roundFrom.value !== undefined && roundFrom.value <= today.value)
const set = (looked: string | null): Change => ({ table: "home", id: "home", set: { looked } })
export const looked = (): Done => ({ key: "round", icon: "insect", text: t.round.done, is: [set(isoDay(today.value))], back: [set(home.value?.looked ?? null)] })
