<script setup lang="ts">
// How the soil of one plant is these days, when to look at it and why just then.
import { computed, ref } from "vue"
import { careOf } from "../../shared/care.ts"
import { strip, why } from "../../shared/pot.ts"
import { outside } from "../../shared/base.ts"
import { sky, when } from "../store/home.ts"
import { LIKELY, type Look, today } from "../store/today.ts"
import { nameOf } from "../store/catalogue.ts"
import { first, said } from "../when.ts"
import { t } from "../words/index.ts"
import Day from "./Day.vue"
import Fact from "./Fact.vue"
import Group from "./Group.vue"
import Link from "./Link.vue"
import Sheet from "./Sheet.vue"
import WeatherBy from "./WeatherBy.vue"

const { look } = defineProps<{ look: Look }>(), asked = ref(false)
const days = computed(() => strip(look.soil, look.soil.spot, sky.value, today.value)), reason = computed(() => why(look.soil, look.soil.spot, sky.value, today.value))
const now = computed(() => look.due <= today.value)
const sentence = computed(() => (!look.soil.last ? t.neverWatered : !now.value ? t.checkOn(...when.on(look.due, today.value)) : look.chance >= LIKELY ? t.likelyToday : t.maybeToday))
/** The plants those days are counted for: this one, or the closest there are. */
const usual = computed(() => {
  const { level, genus, family } = careOf(look.plant), { species, type, pot } = look.plant
  return t.pair(genus ?? family ?? (level === "species" ? nameOf(species!) : type ? t.types[type][0]! : t.noType), t.potIs[pot])
})
/** Weekday above, number below. "Today" where the word is short enough for its narrow place; where it is not, the weekday in bold. */
const name = (day: number): [string, string] => { const word = when.on(day, today.value)[0], [weekday, number] = when.short(day); return [first(day === today.value && word.length < 7 ? word : weekday), number] }
</script>

<template>
  <Group class="soil" :title="t.soil">
    <ol v-if="days.length" :aria-label="t.soil"><Day v-for="d in days" :key="d.day" :soil="d.soil" :name="name(d.day)" :today="d.day === today" /></ol>
    <div class="when"><p>{{ sentence }}</p><Link v-if="reason" @click="asked = true">{{ now ? t.whyToday : t.whyThen }}</Link></div>
    <Sheet v-if="asked && reason" :title="now ? t.whyToday : t.whyThen" @close="asked = false">
      <div class="facts">
        <Fact :label="usual" :value="when.days(reason.base)" />
        <Fact v-if="reason.pot" :label="reason.pot < 0 ? t.potSooner : t.potLater" :value="when.more(reason.pot)" />
        <Fact v-if="reason.weather" :label="outside(look.place) ? t.weatherOut : t.weatherIn" :value="when.more(reason.weather)" />
        <Fact :label="t.inAll" :value="when.days(reason.total)" />
      </div>
      <p>{{ look.soil.learnt ? said(t.count.learnt(look.soil.learnt), t.learntHow) : t.learntNone }}</p>
      <p v-if="!look.plant.type">{{ t.learntNoType }}</p>
      <WeatherBy v-if="reason.weather" />
    </Sheet>
  </Group>
</template>

<style scoped>
ol { display: flex; justify-content: space-between; gap: var(--space-4); margin: 0; padding: var(--space-8) 0; list-style: none; }
.when { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; column-gap: var(--space-12); min-height: 44px; }
.when p { flex: 1 1 150px; font: var(--lead); }
</style>
