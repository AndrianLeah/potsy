<script setup lang="ts">
// For the plants in treatment: the step of today, and whether it is better once the cure is over.
import { computed } from "vue"
import { useRouter } from "vue-router"
import { buzz } from "../effects.ts"
import { type Done, say, useDone } from "../store/done.ts"
import { plants } from "../store/home.ts"
import { change } from "../store/sync.ts"
import { type Due, due, elseQuery, nameOf, sinceText, stepDone } from "../store/trouble.ts"
import { t, troubles } from "../words/index.ts"
import Link from "./Link.vue"
import Row from "./Row.vue"

interface Made extends Done { of: Due }
const { done, early, tell, undo } = useDone<Made>(), router = useRouter()
const keyOf = ({ plant, is }: Due) => `${plant.id} ${is.cause}`, madeOf = (d: Due) => done.value.find((x) => x.key === keyOf(d))
/** What was just done stays where it was, and says so. */
const rows = computed(() => {
  const made = done.value.map((d) => d.of), order = new Map(plants.value.map((p, i) => [p.id, i]))
  return [...due.value.filter((d) => !madeOf(d)), ...made].sort((a, b) => (order.get(a.plant.id) ?? 0) - (order.get(b.plant.id) ?? 0) || a.is.at - b.is.at)
})
const is = (d: Due) => stepDone(d.plant, d.is, d.next!.step)
const detail = ({ is, next }: Due) => (next!.step.times ? t.pair(nameOf(is.cause), troubles.value!.timesOf(next!.nth, next!.step.times)) : nameOf(is.cause))
function ended({ plant, is }: Due, how: "same" | "better"): void {
  if (early.value) return
  buzz(12)
  void change(say(plant.id, how, is.cause)[0])
  if (how === "same") void router.push({ path: `/today/${plant.id}/help`, query: elseQuery(is) })
}
</script>

<template>
  <template v-if="troubles">
    <template v-for="d in rows" :key="keyOf(d)">
      <Row v-if="madeOf(d)" :icon="madeOf(d)!.icon" :title="madeOf(d)!.text" :detail="t.done"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, madeOf(d)!.text)" @click="undo(madeOf(d)!)">{{ t.undo }}</Link></Row>
      <Row v-else-if="d.next" data-warning="cure" :icon="is(d).icon" :title="is(d).text" :detail="detail(d)" :to="`/today/${d.plant.id}/help?cure=${d.is.cause}`"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.done, is(d).text)" @click="tell({ ...is(d), of: d })">{{ t.done }}</Link></Row>
      <Row v-else class="ask" data-warning="better" icon="help" :title="troubles.isBetter(d.plant.name)" :detail="sinceText(d.is)" :to="`/today/${d.plant.id}/help?better=${d.is.cause}`"><Link :aria-disabled="early || undefined" :aria-label="t.pair(troubles.same, troubles.isBetter(d.plant.name))" @click="ended(d, 'same')">{{ troubles.same }}</Link><Link :aria-disabled="early || undefined" :aria-label="t.pair(troubles.better, troubles.isBetter(d.plant.name))" @click="ended(d, 'better')">{{ troubles.better }}</Link></Row>
    </template>
  </template>
</template>

<style scoped>
/* two answers beside it would leave the question one word a line: they go below it, unless they are short */
.ask { --least: 236px; }
</style>
