<script setup lang="ts">
// A crop, on its plant's page: when it began, when it is ready, and when it is over.
import { computed, ref } from "vue"
import { cropOf } from "../../shared/crops.ts"
import type { Plant } from "../../shared/types.ts"
import { buzz } from "../effects.ts"
import { dated, stages, tasks } from "../store/garden.ts"
import { answers, sky, when } from "../store/home.ts"
import { change } from "../store/sync.ts"
import { today } from "../store/today.ts"
import { justChanged } from "../taps.ts"
import { first } from "../when.ts"
import { t } from "../words/index.ts"
import Fact from "./Fact.vue"
import Group from "./Group.vue"
import Link from "./Link.vue"
import Todo from "./Todo.vue"
import When from "./When.vue"

const { plant } = defineProps<{ plant: Plant }>()
const crop = computed(() => cropOf(plant)!), stage = computed(() => stages.value.get(plant.id)), todo = computed(() => tasks.value.filter((k) => k.plant.id === plant.id && k.what === "out"))
const asked = ref<"sown" | "planted">(), early = justChanged(() => stage.value?.picked)
/** The day it was sown, unless it goes in as a bulb; the day it was planted, if it may have been. One that should wait for a warmer night may be out already. */
const days = computed(() => (["sown", "planted"] as const).filter((k) => stage.value?.[k] !== undefined || (k === "sown" ? crop.value.start !== "set" : crop.value.start !== "straight" && (stage.value?.step !== "bed" || todo.value.some((k) => k.cold !== undefined)))))
const dayOf = (day: number | undefined) => (day === undefined ? (stage.value?.step === "bed" ? t.notSet : t.dayGone) : first(when.date(day, today.value)))
const harvest = computed(() => {
  const is = stage.value
  if (!is || is.step === "bed") return
  if (is.last !== undefined) return first(when.ago(sky.value.clock.start(is.last), sky.value.clock.start(today.value)))
  return is.step === "ready" ? first(t.stages.ready) : first(when.within(is.ripe!, today.value))
})
const pickedToday = computed(() => (answers.value.get(plant.id) ?? []).find((a) => a.kind === "harvested" && sky.value.clock.day(a.at) === today.value))
function choose(day: number | undefined): void { const kind = asked.value!; asked.value = undefined; void change(...dated(plant, kind, day)) }
function pick(): void { if (early.value) return; buzz(12); void change({ table: "answer", id: crypto.randomUUID(), add: true, set: { plant: plant.id, kind: "harvested", at: Date.now() } }) }
function unpick(): void { if (early.value) return; buzz(6); void change({ table: "answer", id: pickedToday.value!.id, set: { undone: 1 } }) }
function over(): void { if (early.value) return; buzz(12); void change({ table: "plant", id: plant.id, set: { ended: Date.now() } }) }
</script>

<template>
  <Group :title="t.crop">
    <Todo :tasks="todo" own />
    <div class="facts">
      <Fact v-for="k in days" :key="k" go :label="t[k]" :value="dayOf(stage?.[k])" :open="stage?.[k] === undefined" @click="asked = k" />
      <Fact v-if="harvest" :label="t.harvest" :value="harvest" />
      <Fact v-if="plant.amount" :label="t.amount" :value="plant.amount" />
    </div>
    <div class="do">
      <Link v-if="pickedToday" :aria-disabled="early || undefined" @click="unpick">{{ t.undo }}</Link>
      <Link v-else-if="stage && stage.step !== 'bed'" :aria-disabled="early || undefined" @click="pick">{{ t.pickNow }}</Link>
      <Link :aria-disabled="early || undefined" @click="over">{{ t.over }}</Link>
    </div>
    <When v-if="asked" :title="t[asked]" :day="stage?.[asked]" :min="asked === 'planted' ? stage?.sown : undefined" :max="today" :none="t.dayGone" @close="asked = undefined" @choose="choose" />
  </Group>
</template>

<style scoped>
.do { display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: var(--space-24); }
@media (min-width: 720px) and (min-height: 500px) { .do { justify-content: flex-start; } }
</style>
