<script setup lang="ts">
import { type Component, computed, nextTick, onBeforeUnmount, onBeforeUpdate, ref, shallowRef, watch } from "vue"
import { useRouter } from "vue-router"
import { hourAt } from "../../shared/hours.ts"
import { FULL, type Notice } from "../../shared/notices.ts"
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
import Warned from "../parts/Warned.vue"
import WeatherBy from "../parts/WeatherBy.vue"
import { back, phase, trip } from "../store/away.ts"
import { news } from "../store/garden.ts"
import { home, now, places, plants, sky, unknown, when } from "../store/home.ts"
import { news as jobs } from "../store/month.ts"
import { copyStopped, dry, names, offHere, quiet, toMind, wasAway, weather } from "../store/notices.ts"
import { session } from "../store/session.ts"
import { due, show } from "../store/shown.ts"
import { change, sure } from "../store/sync.ts"
import { left, list, type Listed, soon, spared, today, total } from "../store/today.ts"
import { again } from "../taps.ts"
import { close, news as version, UPDATE } from "../store/version.ts"
import { bare, first, said } from "../when.ts"
import { t } from "../words/index.ts"

const router = useRouter(), count = ref<HTMLElement>(), pot = ref<InstanceType<typeof Pot>>()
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

/** What is drawn over the page for one of the warnings, when the page has been there for a moment and nobody is touching it. Its part comes only then: without it there is just the row. */
const over = shallowRef<{ part: Component; notice: Notice; others: Notice[]; day: boolean }>()
let finger = -Infinity, wait = 0, gone = false
function pressed(): void { finger = performance.now() }
const busy = () => document.hidden || document.querySelector("dialog[open]") !== null || performance.now() - finger < 1500
async function begin(): Promise<void> {
  const is = due.value
  if (!is) return
  const got = await (FULL.has(is.kind) ? import("../storm/Storm.vue") : import("../storm/Peek.vue")).catch(() => undefined)
  if (!got || gone) return
  if (busy()) { wait = window.setTimeout(begin, 600); return }
  const others = show(is), hour = hourAt(now.value, sky.value.clock)
  if (others) over.value = { part: got.default, notice: is, others, day: hour >= 8 && hour < 18 }
}
// not before the server has said what somebody else has already done
watch(() => sure.value && due.value !== undefined && !over.value, (is) => { clearTimeout(wait); if (is) wait = window.setTimeout(begin, 600) }, { immediate: true })
onBeforeUnmount(() => { gone = true; clearTimeout(wait) })

const next = computed(() => (total.value ? soon.value.filter((d) => d.day === today.value + 1) : soon.value.slice(0, 2)))
const rainNext = computed(() => spared(today.value + 1))
const days = computed(() => (next.value.length || !rainNext.value.length ? next.value : [{ day: today.value + 1, looks: [] }]))
const forecast = computed(() => weather.value.length || rainNext.value.length || toMind.value.some((w) => w.kind === "inside"))

const adult = computed(() => session.me?.role === "adult")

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
function allNow(): void { buzz(18); const at = Date.now(); void change(...dry.value.map(({ id: plant }) => ({ table: "answer" as const, id: crypto.randomUUID(), add: true as const, set: { plant, kind: "all", at } }))) }
function returned(watered: boolean): void { buzz(12); void change(...back(watered)) }
</script>

<template>
  <div class="page narrow-first" :class="{ full: plants.length }" @click.capture="tap" @pointerdown.capture.passive="pressed">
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
        <Row v-if="wasAway" data-warning="back" icon="away" :title="t.wereWatered" :detail="t.wereWateredAbout"><Link @click="returned(false)">{{ t.no }}</Link><Link @click="returned(true)">{{ t.yes }}</Link></Row>
        <Row v-else-if="phase === 'eve'" data-warning="leave" icon="away" :title="t.leaving" :detail="dry.length ? t.waterBefore(names(dry)) : t.awayQuiet" to="/away"><Link v-if="dry.length" @click="allNow">{{ t.allWatered }}</Link></Row>
        <Row v-else-if="phase === 'away'" icon="away" :title="t.awayUntil(when.date(trip!.to))" :detail="t.awayQuiet" to="/away" />
        <Warned v-for="w in weather" :key="w.kind" :is="w" />
        <Feed v-if="!quiet" />
        <Row v-for="n in news" :key="n.place.id" :data-warning="n.pick.length ? 'pick' : 'plant'" :icon="n.place.kind" :title="n.place.name" :detail="said(...(n.pick.length ? [t.toPick(names(n.pick))] : []), ...(n.out.length ? [t.toMoveOut(names(n.out))] : []))" :to="`/place/${n.place.id}`" />
        <Row v-if="jobs && !quiet" data-warning="month" icon="month" :title="t.month.title" :detail="bare(jobs)" to="/month" />
        <Round v-if="!quiet" />
        <Warned v-for="w in toMind" :key="w.kind" :is="w" />
        <Cures />
        <Row v-if="offHere" data-warning="off" icon="bell" :title="t.offHere" :detail="t.offHereAbout"><Link @click="router.push('/settings')">{{ t.howTo }}</Link></Row>
        <Row v-if="copyStopped" data-warning="copy" icon="save" :title="t.copyStopped" :detail="t.copyStoppedAbout" to="/settings" />
        <Row v-if="version" data-warning="version" icon="save" :title="t.newVersion(version)" :detail="t.newVersionAbout" :href="UPDATE"><Link @click="close">{{ t.close }}</Link></Row>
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
      <WeatherBy v-if="forecast" />
    </div>
    <Teleport to="body"><component :is="over.part" v-if="over" :notice="over.notice" :others="over.others" :day="over.day" @end="over = undefined" /></Teleport>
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
