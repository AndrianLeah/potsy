<script setup lang="ts">
import { computed, nextTick, onBeforeUpdate, ref, watch } from "vue"
import { useRouter } from "vue-router"
import { DAY } from "../../shared/day.ts"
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
import { change, heard } from "../store/sync.ts"
import { heat, inCold, left, list, type Listed, night, soon, spared, today, total } from "../store/today.ts"
import { again } from "../taps.ts"
import { first, listed } from "../when.ts"
import { lang, t } from "../words/index.ts"

const router = useRouter(), count = ref<HTMLElement>(), pot = ref<InstanceType<typeof Pot>>()
const names = (of: Plant[]) => listed(lang, of.map((p) => p.name), t.count.more)
const sub = computed(() => (unknown.value ? "" : !plants.value.length ? t.noPlants : left.value ? t.count.toCheck(left.value) : total.value ? t.allDone : t.noneThirsty))
/** A leaf for each part of the round, the flower when it is over. */
const step = computed(() => (!plants.value.length ? 0 : left.value ? Math.min(4, Math.ceil(((total.value - left.value) / total.value) * 5)) : 5) as 0 | 1 | 2 | 3 | 4 | 5)
/** When someone last touched this screen, and whether the tap is for what it hit. */
let touched = -Infinity
function tap(e: MouseEvent): void { if (again(e)) { e.preventDefault(); e.stopPropagation() } else touched = performance.now() }
watch(left, (now, before) => {
  // answered on another phone, or a new day: the count is right, and nothing jumps by itself
  if (performance.now() - touched > 1000) return
  void nextTick(() => {
    move(count.value, [{ transform: "translateY(9px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: POP })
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

/** A night may fail, three in a row need someone. What this phone knew before it was opened does not count. */
const copyStopped = computed(() => session.me?.role === "adult" && heard.value > 0 && !!home.value?.copied && heard.value - home.value.copied > 3 * DAY)

/** The rows, for what moves in each when a whole place is answered. */
let rows = new Map<string, InstanceType<typeof CheckRow>>()
onBeforeUpdate(() => { rows = new Map() })
async function all(g: Listed): Promise<void> {
  buzz(18)
  const ids = g.left.map((l) => l.plant.id), at = Date.now()
  void change(...ids.map((plant) => ({ table: "answer" as const, id: crypto.randomUUID(), add: true as const, set: { plant, kind: "all", at } })))
  await nextTick()
  ids.forEach((id, i) => { rows.get(id)?.show("watered", undefined, i * 90) })
}
/** They are in, or covered: for everyone, as long as it stays cold. */
function minded(): void { buzz(12); void change(...inCold.value.map((p) => ({ table: "answer" as const, id: crypto.randomUUID(), add: true as const, set: { plant: p.id, kind: "seen", at: Date.now() } }))) }
</script>

<template>
  <div class="page narrow-first" @click.capture="tap">
    <div class="half stay">
      <header class="top">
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
        <Row v-if="copyStopped" icon="save" :title="t.copyStopped" :detail="t.copyStoppedAbout" to="/settings" />
      </div>
    </div>
    <div class="half">
      <FirstDay v-if="!plants.length && !unknown" />
      <Group v-for="g in list" :key="g.place?.id ?? ''" :title="g.place?.name ?? (places.length ? t.noPlace : '')" :action="g.left.length > 1 ? t.allWatered : undefined" @action="all(g)">
        <CheckRow v-for="l in g.looks" :key="l.plant.id" :ref="(r) => { if (r) rows.set(l.plant.id, r as InstanceType<typeof CheckRow>) }" :look="l" />
      </Group>
      <Group v-for="d in days" :key="d.day" :title="first(when.on(d.day, today)[0])">
        <Row v-if="d.day === today + 1 && rainNext.length" icon="rain" :title="t.rainy" :detail="t.canWait(names(rainNext))" />
        <Row v-for="l in d.looks" :key="l.plant.id" :title="l.plant.name" :detail="l.place?.name" :to="`/today/${l.plant.id}`"><template #picture><Photo :id="l.plant.photo" :of="l.plant.id" /></template></Row>
      </Group>
      <Row v-if="plants.length && home && !home.town && session.me?.role === 'adult'" icon="area" :title="t.tellTown" :detail="t.areaAbout" to="/area" />
      <WeatherBy v-if="weather" />
    </div>
  </div>
</template>
