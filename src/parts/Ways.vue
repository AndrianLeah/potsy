<script setup lang="ts">
// How to water this plant and what to feed it with: the first thing to know in a row, the rest for whoever taps it.
import { computed, ref } from "vue"
import { outside } from "../../shared/base.ts"
import { careOf, monthsAt } from "../../shared/care.ts"
import { feedingOf } from "../../shared/feed.ts"
import type { Plant } from "../../shared/types.ts"
import { waterWay } from "../../shared/water.ts"
import { buzz } from "../effects.ts"
import { fed, feedOn } from "../store/feed.ts"
import { answers, home, now, placeOf, when } from "../store/home.ts"
import { change } from "../store/sync.ts"
import { today } from "../store/today.ts"
import { justChanged } from "../taps.ts"
import { bare, first, said } from "../when.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Fact from "./Fact.vue"
import Link from "./Link.vue"
import Row from "./Row.vue"
import Sheet from "./Sheet.vue"

const { plant } = defineProps<{ plant: Plant }>(), asked = ref<"water" | "feed">()
const way = computed(() => waterWay(plant, home.value?.hardness ?? null))
const water = computed(() => {
  const { when, how, which } = way.value, cool = (how === "pot" || how === "succulent") && outside(placeOf(plant))
  return [[t.watering.when, t.waterWhen[when]], [t.watering.how, said(t.waterHow[how], ...(cool ? [t.waterCool] : []))], [t.watering.which, t.waterWhich[which]]] as const
})

const feeding = computed(() => feedingOf(plant)), next = computed(() => feedOn(plant)), due = computed(() => next.value === today.value)
const last = computed(() => answers.value.get(plant.id)?.find((a) => a.kind === "fed"))
const facts = computed((): [string, string][] => {
  const is = feeding.value
  if (typeof is !== "object") return []
  return [
    [t.feeding.which, t.foods[is.food]], [t.feeding.often, first(t.often[is.often])], [t.feeding.months, when.months(monthsAt(is.months, home.value?.lat ?? null))],
    [t.feeding.last, last.value ? when.day(last.value.at, now.value) : t.feeding.never],
    ...(next.value === undefined ? [] : [[t.feeding.next, due.value ? t.feeding.after : when.date(next.value, today.value)] as [string, string]]),
  ]
})
const about = computed(() => {
  const is = feeding.value
  if (typeof is !== "object") return is ? [t.feeding[is]] : []
  return [is.food === "grains" ? t.feeding.grains : t.feeding.liquid, said(...(careOf(plant).type === "fruitveg" ? [t.feeding.flowers] : []), t.feeding.rest), ...(is.general ? [t.feeding.general] : [])]
})

/** Noted on this visit: it can still be taken back. */
const given = ref(""), noted = computed(() => last.value?.id === given.value), early = justChanged(() => `${noted.value} ${due.value}`)
function feed(): void {
  if (early.value) return
  buzz(12)
  asked.value = undefined; given.value = crypto.randomUUID()
  void change(fed(plant.id, given.value))
}
function undo(): void { if (early.value) return; buzz(6); void change({ table: "answer", id: given.value, set: { undone: 1 } }) }
</script>

<template>
  <Row button icon="drop" :title="t.watering.water" :detail="bare(t.waterWhen[way.when])" @click="asked = 'water'" />
  <Row v-if="feeding" button icon="feed" :title="noted ? t.feeding.done : due ? t.feeding.now : t.feed" :detail="typeof feeding === 'object' ? t.pair(t.foods[feeding.food], t.often[feeding.often]) : t.little" @click="asked = 'feed'">
    <Link v-if="noted" :aria-disabled="early || undefined" @click.stop="undo">{{ t.undo }}</Link>
    <Link v-else-if="due" :aria-disabled="early || undefined" @click.stop="feed">{{ t.done }}</Link>
  </Row>
  <Sheet v-if="asked === 'water'" :title="t.watering.water" @close="asked = undefined">
    <p v-for="[label, text] in water" :key="label"><b>{{ label }}</b>{{ text }}</p>
  </Sheet>
  <Sheet v-if="asked === 'feed'" :title="t.feed" @close="asked = undefined">
    <div v-if="facts.length" class="facts"><Fact v-for="[label, value] in facts" :key="label" :label="label" :value="value" /></div>
    <p v-for="text in about" :key="text">{{ text }}</p>
    <Button v-if="facts.length" second @click="feed">{{ t.feeding.today }}</Button>
  </Sheet>
</template>

<style scoped>
p b { display: block; font: var(--strong); color: var(--ink); }
</style>
