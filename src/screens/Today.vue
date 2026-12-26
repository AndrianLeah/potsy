<script setup lang="ts">
import { computed, nextTick, onBeforeUpdate, ref, watch } from "vue"
import { useRouter } from "vue-router"
import type { Plant } from "../../shared/types.ts"
import { device } from "../device.ts"
import { burst, buzz, cheer, move, POP } from "../effects.ts"
import CheckRow from "../parts/CheckRow.vue"
import Connection from "../parts/Connection.vue"
import FirstDay from "../parts/FirstDay.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Photo from "../parts/Photo.vue"
import Pot from "../parts/Pot.vue"
import Row from "../parts/Row.vue"
import WeatherBy from "../parts/WeatherBy.vue"
import { home, places, plants, sky, unknown, when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { reminders } from "../store/push.ts"
import { session } from "../store/session.ts"
import { change } from "../store/sync.ts"
import { heat, inCold, left, list, type Listed, night, soon, spared, today, total } from "../store/today.ts"
import { first, listed } from "../when.ts"
import { lang, t } from "../words/index.ts"

const router = useRouter(), count = ref<HTMLElement>(), pot = ref<InstanceType<typeof Pot>>()
const names = (of: Plant[]) => listed(lang, of.map((p) => p.name), t.count.more)
const sub = computed(() => (unknown.value ? "" : !plants.value.length ? t.noPlants : left.value ? t.count.toCheck(left.value) : total.value ? t.allDone : t.noneThirsty))
/** A leaf for each part of the round, the flower when it is over. */
const step = computed(() => (!plants.value.length ? 0 : left.value ? Math.min(4, Math.ceil(((total.value - left.value) / total.value) * 5)) : 5) as 0 | 1 | 2 | 3 | 4 | 5)
watch(left, (now, before) => {
  void nextTick(() => {
    move(count.value, [{ transform: "translateY(9px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: POP })
    // answered here or on another phone: it is the family's round
    if (now >= before || !pot.value) return
    cheer(pot.value.$el as Element)
    if (!now && total.value) { buzz(24); burst(pot.value.$el as Element) }
  })
})

const next = computed(() => (total.value ? soon.value.filter((d) => d.day === today.value + 1) : soon.value.slice(0, 2)))
const rainToday = computed(() => spared(today.value)), rainNext = computed(() => spared(today.value + 1))
const days = computed(() => (next.value.length || !rainNext.value.length ? next.value : [{ day: today.value + 1, looks: [] }]))
const weather = computed(() => inCold.value.length || heat.value !== undefined || rainToday.value.length || rainNext.value.length)
const mayBeReminded = computed(() => device !== "computer" && reminders.value !== "on" && plants.value.length && house.member.get(session.me?.id ?? "")?.remind === 1)

/** The rows, to pass "all watered" on to each. */
let rows = new Map<string, InstanceType<typeof CheckRow>>()
onBeforeUpdate(() => { rows = new Map() })
function all(g: Listed): void {
  buzz(18)
  g.left.forEach(({ plant }, i) => { setTimeout(() => { void rows.get(plant.id)?.answer("watered") }, i * 90) })
}
/** They are in, or covered: for everyone, as long as it stays cold. */
function minded(): void { buzz(12); void change(...inCold.value.map((p) => ({ table: "answer" as const, id: crypto.randomUUID(), add: true as const, set: { plant: p.id, kind: "seen", at: Date.now() } }))) }
</script>

<template>
  <div class="page">
    <header>
      <div>
        <h1>{{ t.tabs.today }}</h1>
        <p ref="count" class="lead" role="status">{{ sub }}</p>
      </div>
      <Pot v-if="!unknown" ref="pot" :step="step" />
    </header>
    <div>
      <Connection />
      <Row v-if="inCold.length" icon="cold" :title="t.tonight(when.degrees(sky.at(night)!.tmin))" :detail="t.shelter(names(inCold))"><Link @click="minded">{{ t.done }}</Link></Row>
      <Row v-if="heat !== undefined" icon="today" :title="t.hotDay(when.degrees(heat))" :detail="t.hotAbout" />
      <Row v-if="rainToday.length" icon="rain" :title="t.rainy" :detail="t.canWait(names(rainToday))" />
      <Row v-if="mayBeReminded" icon="bell" :title="t.offHere" :detail="t.offHereAbout"><Link @click="router.push('/settings')">{{ t.howTo }}</Link></Row>
    </div>
    <FirstDay v-if="!plants.length && !unknown" />
    <Group v-for="g in list" :key="g.place?.id ?? ''" :title="g.place?.name ?? (places.length ? t.noPlace : '')" :action="g.left.length > 1 ? t.allWatered : undefined" @action="all(g)">
      <CheckRow v-for="l in g.looks" :key="l.plant.id" :ref="(r) => { if (r) rows.set(l.plant.id, r as InstanceType<typeof CheckRow>) }" :look="l" />
    </Group>
    <Group v-for="d in days" :key="d.day" :title="first(when.on(d.day, today)[0])">
      <Row v-if="d.day === today + 1 && rainNext.length" icon="rain" :title="t.rainy" :detail="t.canWait(names(rainNext))" />
      <Row v-for="l in d.looks" :key="l.plant.id" :title="l.plant.name" :detail="l.place?.name" :to="`/plant/${l.plant.id}`"><template #picture><Photo :id="l.plant.photo" :of="l.plant.id" /></template></Row>
    </Group>
    <Row v-if="plants.length && home && !home.town && session.me?.role === 'adult'" icon="area" :title="t.tellTown" :detail="t.areaAbout" to="/area" />
    <WeatherBy v-if="weather" />
  </div>
</template>

<style scoped>
header { display: flex; align-items: flex-end; justify-content: space-between; }
.lead { font: var(--lead); color: var(--ink2); min-height: 22px; }
</style>
