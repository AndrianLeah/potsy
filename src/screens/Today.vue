<script setup lang="ts">
import { computed, nextTick, onBeforeUpdate, ref, watch } from "vue"
import { useRouter } from "vue-router"
import { waits } from "../../shared/away.ts"
import { DAY } from "../../shared/day.ts"
import type { Plant } from "../../shared/types.ts"
import { device } from "../device.ts"
import { burst, buzz, cheer, move, POP } from "../effects.ts"
import CheckRow from "../parts/CheckRow.vue"
import Connection from "../parts/Connection.vue"
import Cures from "../parts/Cures.vue"
import Feed from "../parts/Feed.vue"
import FirstDay from "../parts/FirstDay.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import OpenFamily from "../parts/OpenFamily.vue"
import Photo from "../parts/Photo.vue"
import Pot from "../parts/Pot.vue"
import Round from "../parts/Round.vue"
import Row from "../parts/Row.vue"
import WeatherBy from "../parts/WeatherBy.vue"
import { asks, back, phase, trip } from "../store/away.ts"
import { news } from "../store/garden.ts"
import { home, places, plants, sky, unknown, when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { news as jobs } from "../store/month.ts"
import { reminders } from "../store/push.ts"
import { session } from "../store/session.ts"
import { change, heard } from "../store/sync.ts"
import { heat, inCold, left, list, type Listed, looks, night, soon, spared, today, total } from "../store/today.ts"
import { again } from "../taps.ts"
import { close, news as version, UPDATE } from "../store/version.ts"
import { bare, first, listed, said } from "../when.ts"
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

const adult = computed(() => session.me?.role === "adult")

/** A night may fail, three in a row need someone. What this phone knew before it was opened does not count. */
const copyStopped = computed(() => adult.value && heard.value > 0 && !!home.value?.copied && heard.value - home.value.copied > 3 * DAY)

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
/** On the evening before a holiday, those that as they are now would not last until the return: the same as in the reminder of that evening. */
const dry = computed(() => (phase.value === "eve" ? [...looks.value.values()].filter((l) => !l.said && (l.due <= today.value || (!waits(l.plant) && l.due < trip.value!.to))).map((l) => l.plant) : []))
function allNow(): void { buzz(18); const at = Date.now(); void change(...dry.value.map(({ id: plant }) => ({ table: "answer" as const, id: crypto.randomUUID(), add: true as const, set: { plant, kind: "all", at } }))) }
function returned(watered: boolean): void { buzz(12); void change(...back(watered)) }
/** They are in, or covered: for everyone, as long as it stays cold. */
function minded(): void { buzz(12); void change(...inCold.value.map((p) => ({ table: "answer" as const, id: crypto.randomUUID(), add: true as const, set: { plant: p.id, kind: "seen", at: Date.now() } }))) }
</script>

<template>
  <div class="page narrow-first" :class="{ full: plants.length }" @click.capture="tap">
    <div class="half stay">
      <header class="top">
        <div>
          <OpenFamily />
          <h1>{{ t.tabs.today }}</h1>
          <p ref="count" class="lead" role="status">{{ sub }}</p>
        </div>
        <Pot v-if="!unknown" ref="pot" :step="step" />
      </header>
      <div class="rows two">
        <Connection />
        <Row v-if="asks && adult" icon="away" :title="t.wereWatered" :detail="t.wereWateredAbout"><Link @click="returned(false)">{{ t.no }}</Link><Link @click="returned(true)">{{ t.yes }}</Link></Row>
        <Row v-else-if="phase === 'eve'" icon="away" :title="t.leaving" :detail="dry.length ? t.waterBefore(names(dry)) : t.awayQuiet" to="/away"><Link v-if="dry.length" @click="allNow">{{ t.allWatered }}</Link></Row>
        <Row v-else-if="phase === 'away'" icon="away" :title="t.awayUntil(when.date(trip!.to))" :detail="t.awayQuiet" to="/away" />
        <Row v-if="inCold.length" icon="cold" :title="t.tonight(when.degrees(sky.at(night)!.tmin))" :detail="t.shelter(names(inCold))"><Link @click="minded">{{ t.done }}</Link></Row>
        <Row v-if="heat !== undefined" icon="today" :title="t.hotDay(when.degrees(heat))" :detail="t.hotAbout" />
        <Row v-if="rainToday.length" icon="rain" :title="t.rainy" :detail="t.canWait(names(rainToday))" />
        <Feed v-if="phase !== 'eve' && phase !== 'away'" />
        <Row v-for="n in news" :key="n.place.id" :icon="n.place.kind" :title="n.place.name" :detail="said(...(n.pick.length ? [t.toPick(names(n.pick))] : []), ...(n.out.length ? [t.toMoveOut(names(n.out))] : []))" :to="`/place/${n.place.id}`" />
        <Row v-if="jobs && phase !== 'eve' && phase !== 'away'" icon="month" :title="t.month.title" :detail="bare(jobs)" to="/month" />
        <Round v-if="phase !== 'eve' && phase !== 'away'" />
        <Cures />
        <Row v-if="mayBeReminded" icon="bell" :title="t.offHere" :detail="t.offHereAbout"><Link @click="router.push('/settings')">{{ t.howTo }}</Link></Row>
        <Row v-if="copyStopped" icon="save" :title="t.copyStopped" :detail="t.copyStoppedAbout" to="/settings" />
        <Row v-if="version" icon="save" :title="t.newVersion(version)" :detail="t.newVersionAbout" :href="UPDATE"><Link @click="close">{{ t.close }}</Link></Row>
      </div>
    </div>
    <div class="half">
      <FirstDay v-if="!plants.length && !unknown" />
      <div v-if="list.length" class="through groups">
        <Group v-for="g in list" :key="g.place?.id ?? ''" class="cards" :style="{ '--n': g.looks.length }" :title="g.place?.name ?? (places.length ? t.noPlace : '')" :action="g.left.length > 1 ? t.allWatered : undefined" @action="all(g)">
          <CheckRow v-for="l in g.looks" :key="l.plant.id" :ref="(r) => { if (r) rows.set(l.plant.id, r as InstanceType<typeof CheckRow>) }" :look="l" />
        </Group>
      </div>
      <Group v-for="d in days" :key="d.day" class="rows many" :title="first(when.on(d.day, today)[0])">
        <Row v-if="d.day === today + 1 && rainNext.length" icon="rain" :title="t.rainy" :detail="t.canWait(names(rainNext))" />
        <Row v-for="l in d.looks" :key="l.plant.id" :title="l.plant.name" :detail="l.place?.name" :to="`/today/${l.plant.id}`"><template #picture><Photo :id="l.plant.photo" :of="l.plant.id" /></template></Row>
      </Group>
      <Row v-if="plants.length && home && !home.town && adult" icon="area" :title="t.tellTown" :detail="t.areaAbout" to="/area" />
      <WeatherBy v-if="weather" />
    </div>
  </div>
</template>

<style scoped>
/* where the screen is on its side: what there is to do at the left, one thing under the other, and the plants beside it */
@media (min-width: 1000px) and (min-height: 500px) and (orientation: landscape) {
  .full { --cols: 4; --second: 72px; display: grid; grid-template-columns: 296px minmax(0, 1fr); column-gap: var(--space-24); align-items: start; }
  .full > .half { display: flex; flex-direction: column; gap: var(--space-12); min-width: 0; }
  .full .rows.two { grid-template-columns: minmax(0, 1fr); }
  .full .two > :deep(.row) { flex-wrap: wrap; }
  /* what can be done with it is under its words */
  .full .two > :deep(.row) > .open { flex-basis: 100%; }
  .full .two > :deep(.row) > .act { margin: calc(-1 * var(--space-12)) 0 0 calc(var(--before) + var(--space-12)); }
}
@media (min-width: 1360px) and (min-height: 500px) and (orientation: landscape) { .full { --cols: 5; } }
</style>
