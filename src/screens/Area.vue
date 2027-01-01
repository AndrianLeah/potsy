<script setup lang="ts">
// Where the home is: from this come rain, frost, heat and how fast the pots dry.
import { computed, ref, watch } from "vue"
import { DAY } from "../../shared/day.ts"
import Bar from "../parts/Bar.vue"
import Fact from "../parts/Fact.vue"
import Field from "../parts/Field.vue"
import Group from "../parts/Group.vue"
import Row from "../parts/Row.vue"
import Tap from "../parts/Tap.vue"
import WeatherBy from "../parts/WeatherBy.vue"
import { home, sky, when } from "../store/home.ts"
import { useSend } from "../store/send.ts"
import { api, session } from "../store/session.ts"
import { exchange } from "../store/sync.ts"
import { today } from "../store/today.ts"
import { first } from "../when.ts"
import { errorText, lang, t } from "../words/index.ts"

interface Town { name: string; where: string; lat: number; lon: number; tz: string }
const text = ref(""), found = ref<Town[]>(), failed = ref("")
let asked = "", soon = 0
async function look(): Promise<void> {
  clearTimeout(soon)
  const name = text.value.trim()
  if (!name || name === asked) return
  asked = name; failed.value = ""
  try {
    const { towns } = await api<{ towns: Town[] }>("POST", "town/search", { name, lang })
    // the answers may come in another order than the questions
    if (asked === name) found.value = towns
  } catch (e) { if (asked === name) { asked = ""; found.value = undefined; failed.value = errorText(e) } }
}
// whoever stops writing has finished
watch(text, () => { clearTimeout(soon); if (text.value.trim().length > 1) soon = window.setTimeout(look, 600); else { asked = ""; found.value = undefined } })

let chosen: Town
const { wrong, busy, send } = useSend(async () => {
  await api("PUT", "town", { name: chosen.name, lat: chosen.lat, lon: chosen.lon, tz: chosen.tz })
  text.value = ""; found.value = undefined
  await exchange()
})
function choose(town: Town): void { chosen = town; void send() }

/** The last frost of most springs there. */
const frost = computed(() => { const f = home.value?.frost_last; return typeof f !== "number" ? "" : f ? when.date(Date.UTC(2025, 0, f) / DAY) : t.rarelyFreezes })
const days = computed(() => [today.value, today.value + 1].flatMap((day) => {
  const w = sky.value.at(day), range = w && `${Math.round(w.tmin) + 0} / ${when.degrees(w.tmax)}`
  return range ? [{ day, value: w.rain >= 1 ? t.pair(range, when.rain(w.rain)) : range }] : []
}))
</script>

<template>
  <div class="page split area">
    <div class="head">
      <Bar to="/home" />
      <h1>{{ t.area }}</h1>
      <p class="lead">{{ t.areaAbout }}</p>
    </div>
    <div class="half">
      <form v-if="session.me?.role === 'adult'" class="part" @submit.prevent="look">
        <Field v-model="text" :label="t.town" icon="area" :wrong="failed || wrong" type="search" enterkeyhint="search" autocomplete="off" maxlength="40" />
      </form>
      <p v-else>{{ t.onlyAdults }}</p>
      <div v-if="found" role="status">
        <Row v-for="town in found" :key="`${town.lat} ${town.lon}`" button icon="area" :title="town.name" :detail="town.where" :aria-busy="busy" @click="choose(town)" />
        <p v-if="!found.length" class="lead">{{ t.noTown }}</p>
        <a v-else class="credit" href="https://www.geonames.org/" target="_blank" rel="noopener">{{ t.townsBy }}</a>
      </div>
      <Group v-if="home?.town && !found" :title="home.town">
        <div v-if="days.length || frost" class="facts"><Fact v-for="d in days" :key="d.day" :label="first(when.on(d.day, today)[0])" :value="d.value" /><Fact v-if="frost" :label="t.lastFrost" :value="frost" /></div>
        <WeatherBy v-if="days.length || frost" />
      </Group>
    </div>
    <div class="half">
      <Tap v-if="!found" />
    </div>
  </div>
</template>

<style scoped>
@media (min-width: 1000px) and (min-height: 500px) and (orientation: landscape) {
  /* the town, the tap water, and the plants that mind it */
  .page.area { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
  .area > .half { max-width: none; }
}
</style>
