<script setup lang="ts">
// Before a holiday: two dates, and it says who will be thirsty, when, and what to send to whoever comes by.
import { computed, ref } from "vue"
import { buzz } from "../effects.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Fact from "../parts/Fact.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import PlantRow from "../parts/PlantRow.vue"
import WeatherBy from "../parts/WeatherBy.vue"
import When from "../parts/When.vue"
import { dates, letter, phase, save, thirsty, type Thirsty, trip } from "../store/away.ts"
import { plants, when } from "../store/home.ts"
import { session } from "../store/session.ts"
import { change } from "../store/sync.ts"
import { today } from "../store/today.ts"
import { first, listed } from "../when.ts"
import { lang, t } from "../words/index.ts"

const adult = computed(() => session.me?.role === "adult"), asked = ref<"from" | "to">(), copied = ref(false)
const say = (day: number | undefined) => (day === undefined ? t.notSet : first(when.long(day)))
function choose(day: number | undefined): void {
  const { from, to } = dates.value, was = asked.value!
  asked.value = undefined
  if (day === undefined) return
  // a day to be back that has passed before they leave is asked again, and so is the one that was never told
  if (was === "from") { const on = to !== undefined && to > day; void change(save(day, on ? to : undefined)); if (!on) asked.value = "to" } else void change(save(from, day))
}
function drop(): void { buzz(6); void change(save(undefined, undefined)) }
/** Up to three days by name; of more, the first and how often from there. */
function about(p: Thirsty): string {
  const names = p.days.map((d) => when.long(d)), every = Math.round((p.days.at(-1)! - p.days[0]!) / (p.days.length - 1))
  const days = names.length < 4 ? listed(lang, names, t.count.more) : t.pair(names[0]!, every < 2 ? t.thenDaily : t.thenEvery(every))
  return first(p.rain ? t.pair(days, t.ifDry) : days)
}
const others = computed(() => plants.value.length - thirsty.value.length)
/** The evening before, or today when it is already here. */
const eve = computed(() => (trip.value ? when.long(Math.max(trip.value.from - 1, today.value)) : ""))
async function send(): Promise<void> {
  if (navigator.share) { await navigator.share({ text: letter() }).catch(() => {}); return }
  await navigator.clipboard.writeText(letter())
  copied.value = true
}
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar to="/home" />
      <h1>{{ t.away }}</h1>
      <p class="lead">{{ t.awayAbout }}</p>
      <div class="facts">
        <Fact :go="adult" :label="t.goingOn" :value="say(dates.from)" :open="dates.from === undefined" @click="adult && (asked = 'from')" />
        <Fact :go="adult && dates.from !== undefined" :label="t.backOn" :value="say(dates.to)" :open="dates.to === undefined" @click="adult && dates.from !== undefined && (asked = 'to')" />
      </div>
      <Link v-if="adult && dates.from !== undefined" @click="drop">{{ t.dropDates }}</Link>
      <When v-if="asked === 'from'" :title="t.goingOn" :day="dates.from" :min="today" @close="asked = undefined" @choose="choose" />
      <When v-if="asked === 'to' && dates.from !== undefined" :title="t.backOn" :day="dates.to" :min="Math.max(dates.from + 1, today)" @close="asked = undefined" @choose="choose" />
    </div>
    <div v-if="trip && phase !== 'back' && plants.length" class="half">
      <Group :title="thirsty.length ? t.thirstyWill(thirsty.length) : t.noneWill">
        <PlantRow v-for="p in thirsty" :key="p.plant.id" :plant="p.plant" :detail="about(p)" />
        <p v-if="others && phase !== 'away'">{{ thirsty.length ? t.othersLast(others, eve) : t.allLast(eve) }}</p>
      </Group>
      <Button v-if="thirsty.length" @click="send">{{ copied ? t.copied : t.sendList }}</Button>
      <Group v-if="phase !== 'away'" :title="t.beforeGoing"><p v-for="tip in t.beforeGoingTips" :key="tip">{{ tip }}</p></Group>
      <WeatherBy />
    </div>
  </div>
</template>
