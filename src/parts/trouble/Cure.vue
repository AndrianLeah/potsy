<script setup lang="ts">
// A cure: what to do today, what comes later and when, the plants around it, and when to give up.
import { computed, ref } from "vue"
import { alone } from "../../../shared/diagnose.ts"
import { type Case, CURES, quitOf, type Step, stepsOf, timesOf } from "../../../shared/trouble.ts"
import type { Plant } from "../../../shared/types.ts"
import { keepColumns } from "../../columns.ts"
import { buzz } from "../../effects.ts"
import { now, placeOf, plantsIn, when } from "../../store/home.ts"
import { mayTake, takeAway } from "../../store/growth.ts"
import { photosOfCase, take } from "../../store/problem.ts"
import { useSend } from "../../store/send.ts"
import { change } from "../../store/sync.ts"
import { soilOf } from "../../store/repot.ts"
import { today } from "../../store/today.ts"
import { askFor, dayFor, dayOf, iconOf, inPot, nameOf, nextFor, REPORT, stepDone, stepUndone, tagsFor } from "../../store/trouble.ts"
import { justChanged } from "../../taps.ts"
import { bare, first, inside, listed } from "../../when.ts"
import { lang, t, troubles } from "../../words/index.ts"
import Bar from "../Bar.vue"
import Camera from "../Camera.vue"
import Group from "../Group.vue"
import type { IconName } from "../icons.ts"
import Link from "../Link.vue"
import Photo from "../Photo.vue"
import Row from "../Row.vue"

const { plant, is, early } = defineProps<{ plant: Plant; about: string; parent: string; is: Case; /** To the page that asks whether it is better. */ better: string; early: boolean }>()
const emit = defineEmits<{ not: []; over: [] }>(), w = troubles.value!
const tags = computed(() => tagsFor(plant)), steps = computed(() => stepsOf(is.cause, tags.value)), next = computed(() => nextFor(plant, is)), ask = computed(() => askFor(plant, is)), quit = computed(() => quitOf(is.cause, tags.value))

interface Line { key: string; icon: IconName; title: string; detail: string; step: Step; /** It can be done now, or taken back. */ tap?: "do" | "undo" }
const lastOf = (s: Step) => is.done[s.do]?.at(-1), madeToday = (s: Step) => { const last = lastOf(s); return !!last && dayOf(last.at) === today.value }
/** Which soil depends on the plant: an orchid wants bark, a cactus sand. */
const about = ({ do: key }: Step) => { const detail = w.steps[key][1]; return key === "limefree" ? soilOf(plant) : key === "newsoil" ? t.pair(soilOf(plant), inside(lang, detail)) : detail }
function line(step: Step): Line {
  const title = w.steps[step.do][0], last = lastOf(step), is = { key: step.do, icon: iconOf(step.do), title, step }
  if (last && (!step.every || madeToday(step))) return { ...is, detail: t.pair(t.done, when.ago(last.at, now.value)), ...(madeToday(step) && { tap: "undo" }) }
  return { ...is, detail: about(step), ...(!step.read && { tap: "do" }) }
}
const again = computed(() => steps.value.find((s) => s.every))
/** What is for today, or was for a day before; and what has a day to come. */
const groups = computed(() => {
  const on = new Map<number, Line[]>(), put = (day: number, l: Line) => { const at = Math.max(day, today.value); on.set(at, [...(on.get(at) ?? []), l]) }
  for (const s of steps.value) {
    if (s.do === "neighbours" || (s.do === "paper" && again.value)) continue
    if (!s.every) put(lastOf(s) ? today.value : dayFor(plant, is, s), line(s))
    else if (madeToday(s) || (next.value?.step === s && next.value.day <= today.value)) put(today.value, line(s))
  }
  return [...on].sort(([a], [b]) => a - b).map(([day, lines]) => ({ day, title: dayText(day), lines: lines.map((l) => (day > today.value ? { ...l, tap: undefined } : l)) }))
})
const dayText = (day: number) => { const n = day - today.value; return n <= 0 ? t.tabs.today : n % 7 === 0 ? w.inWeeks(n / 7) : first(when.on(day, today.value)[0]) }
/** How often what is done again and again was done, and when it is its turn again. */
const turns = computed(() => {
  const s = again.value
  if (!s) return
  const n = timesOf(is, s, dayOf), then = next.value?.step === s && next.value.day > today.value ? [inside(lang, w.nextOn(when.on(next.value.day, today.value)[0]))] : []
  return n ? [w.doneOf(n, s.times!), ...then].reduce(t.pair) : w.timesOf(1, s.times!)
})
const paper = computed(() => (again.value ? steps.value.find((s) => s.do === "paper") : undefined))
/** The plants of the same place, for what goes from one to the other. */
const near = computed(() => { const place = placeOf(plant)?.id; return place && steps.value.some((s) => s.do === "neighbours") ? (plantsIn.value.get(place) ?? []).filter((p) => p.id !== plant.id) : [] })
const look = computed(() => { const s = steps.value.find((s) => s.do === "neighbours"); return s && near.value.length ? line(s) : undefined })

/** As it was when it began: weeks later nobody remembers. */
const shot = computed(() => photosOfCase(plant.id, is).then), camera = ref<InstanceType<typeof Camera>>()
let files: File[] = []
const { wrong, busy, send: keep } = useSend(async () => { const done = await take(plant, is, files[0]!); await change(...done.is) })
/** A row that was just tapped has another word under the finger. */
const soon = justChanged(() => `${Object.values(is.done).flat().length} ${shot.value?.id}`)
function photograph(): void { if (!soon.value && !early && !busy.value) camera.value!.open() }
function unphotograph(): void { if (soon.value || early) return; buzz(6); void takeAway(plant.id, shot.value!.id) }
function tap({ step, tap }: Line): void {
  if (soon.value || early) return
  if (tap === "do") { buzz(12); void change(...stepDone(plant, is, step).is) }
  else { buzz(6); void change(...stepUndone(plant, is, step)) }
}
</script>

<template>
  <div class="page sections two" @pointerdown.capture="keepColumns" @keydown.capture="keepColumns">
    <div class="head">
      <Bar :to="parent" />
      <h1>{{ nameOf(is.cause) }}</h1>
      <p class="lead">{{ t.pair(plant.name, t.since(when.date(dayOf(is.at)))) }}</p>
    </div>
    <div class="half">
      <Row v-if="ask <= today" class="part" icon="help" :title="w.isBetter(plant.name)" :detail="w.askBetterAbout" :to="better" />
      <Row v-if="shot" :title="w.photoOf" :detail="first(when.date(dayOf(shot.at)))"><template #picture><Photo :id="shot.id" /></template><Link v-if="dayOf(shot.at) === today && mayTake(shot)" :aria-label="t.pair(t.undo, w.photoOf)" :aria-disabled="soon || early || undefined" @click="unphotograph">{{ t.undo }}</Link></Row>
      <Row v-else icon="camera" :title="w.photo" :detail="w.photoWhy"><Link :aria-label="t.pair(t.month.take, w.photo)" :aria-disabled="soon || early || busy || undefined" @click="photograph">{{ t.month.take }}</Link></Row>
      <p v-if="wrong" role="alert">{{ wrong }}</p>
      <Group v-for="g in groups" :key="g.day" :title="g.title">
        <Row v-for="l in g.lines" :key="l.key" :icon="l.icon" :title="l.title" :detail="l.detail"><Link v-if="l.tap" :aria-label="t.pair(l.tap === 'do' ? t.done : t.undo, l.title)" :aria-disabled="soon || early || undefined" @click="tap(l)">{{ l.tap === "do" ? t.done : t.undo }}</Link></Row>
      </Group>
    </div>
    <div class="half">
      <Group v-if="again" :title="w.weekly(again.times!)">
        <Row :icon="iconOf(again.do)" :title="w.steps[again.do][0]" :detail="turns" />
        <Row v-if="paper" :icon="iconOf('paper')" :title="w.steps.paper[0]" :detail="w.steps.paper[1]" />
        <p>{{ w.weeklyAbout }}</p>
      </Group>
      <Group v-if="ask > today" :title="dayText(ask)"><Row icon="leaf" :title="w.askBetter" :detail="w.askBetterAbout" /></Group>
      <Group v-if="look" :title="w.others"><Row :icon="look.icon" :title="bare(t.feedFor(look.title, listed(lang, near.map((p) => p.name), t.count.more)))" :detail="lastOf(look.step) ? look.detail : undefined"><Link v-if="look.tap" :aria-label="t.pair(look.tap === 'do' ? t.done : t.undo, look.title)" :aria-disabled="soon || early || undefined" @click="tap(look)">{{ look.tap === "do" ? t.done : t.undo }}</Link></Row></Group>
      <Group v-else-if="inPot(plant) && alone(is.cause)" :title="w.others"><p>{{ w.stays }}</p></Group>
      <Group v-if="quit" :title="w.quit"><p>{{ w.quits[quit] }}</p></Group>
      <Row v-if="CURES[is.cause].report" class="part" icon="share" :title="w.report" :detail="w.mattersWhy" :href="REPORT" />
      <Link class="part" :aria-disabled="early || undefined" @click="emit('not')">{{ w.notThis }}</Link>
      <Link :aria-disabled="early || undefined" @click="emit('over')">{{ w.passed }}</Link>
      <Camera ref="camera" class="last" from="camera" @photos="files = $event; keep()" />
    </div>
  </div>
</template>
