<script setup lang="ts">
// A cure: what to do today, what comes later and when, the plants around it, and when to give up.
import { computed } from "vue"
import { alone } from "../../../shared/diagnose.ts"
import { askOn, type Case, CURES, nextOf, type Step, stepsOf, timesOf } from "../../../shared/trouble.ts"
import type { Plant } from "../../../shared/types.ts"
import { buzz } from "../../effects.ts"
import { now, placeOf, plantsIn, when } from "../../store/home.ts"
import { change } from "../../store/sync.ts"
import { today } from "../../store/today.ts"
import { dayOf, iconOf, inPot, nameOf, REPORT, stepDone } from "../../store/trouble.ts"
import { justChanged } from "../../taps.ts"
import { bare, first, inside, listed } from "../../when.ts"
import { lang, t, troubles } from "../../words/index.ts"
import Bar from "../Bar.vue"
import Group from "../Group.vue"
import type { IconName } from "../icons.ts"
import Link from "../Link.vue"
import Row from "../Row.vue"

const { plant, is, early } = defineProps<{ plant: Plant; about: string; parent: string; is: Case; /** To the page that asks whether it is better. */ better: string; early: boolean }>()
const emit = defineEmits<{ not: []; over: [] }>(), w = troubles.value!
const potted = computed(() => inPot(plant)), steps = computed(() => stepsOf(is.cause, potted.value)), next = computed(() => nextOf(is, potted.value, dayOf)), ask = computed(() => askOn(is, potted.value, dayOf))

interface Line { key: string; icon: IconName; title: string; detail: string; step: Step; /** It can be done now, or taken back. */ tap?: "do" | "undo" }
const lastOf = (s: Step) => is.done[s.do]?.at(-1), madeToday = (s: Step) => { const last = lastOf(s); return !!last && dayOf(last.at) === today.value }
function line(step: Step): Line {
  const [title, detail] = w.steps[step.do], last = lastOf(step), is = { key: step.do, icon: iconOf(step.do), title, step }
  if (last && (!step.every || madeToday(step))) return { ...is, detail: t.pair(t.done, when.ago(last.at, now.value)), ...(madeToday(step) && { tap: "undo" }) }
  return { ...is, detail, ...(!step.read && { tap: "do" }) }
}
const again = computed(() => steps.value.find((s) => s.every))
/** What is for today, or was for a day before; and what has a day to come. */
const groups = computed(() => {
  const on = new Map<number, Line[]>(), put = (day: number, l: Line) => { const at = Math.max(day, today.value); on.set(at, [...(on.get(at) ?? []), l]) }
  for (const s of steps.value) {
    if (s.do === "neighbours" || (s.do === "paper" && again.value)) continue
    if (!s.every) put(lastOf(s) ? today.value : dayOf(is.at) + (s.day ?? 0), line(s))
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

/** A row that was just tapped has another word under the finger. */
const soon = justChanged(() => Object.values(is.done).flat().length)
function tap({ step, tap }: Line): void {
  if (soon.value || early) return
  if (tap === "do") { buzz(12); void change(...stepDone(plant, is, step).is) }
  else { buzz(6); void change({ table: "answer", id: lastOf(step)!.id, set: { undone: 1 } }) }
}
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar :to="parent" />
      <h1>{{ nameOf(is.cause) }}</h1>
      <p class="lead">{{ t.pair(plant.name, t.since(when.date(dayOf(is.at)))) }}</p>
      <Row v-if="ask <= today" class="part" icon="help" :title="w.isBetter(plant.name)" :detail="w.askBetterAbout" :to="better" />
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
      <Group v-else-if="potted && alone(is.cause)" :title="w.others"><p>{{ w.stays }}</p></Group>
      <Group v-if="CURES[is.cause].quit" :title="w.quit"><p>{{ w.quits[CURES[is.cause].quit!] }}</p></Group>
      <Row v-if="CURES[is.cause].report" class="part" icon="share" :title="w.report" :detail="w.mattersWhy" :href="REPORT" />
      <Link class="part" :aria-disabled="early || undefined" @click="emit('not')">{{ w.notThis }}</Link>
      <Link :aria-disabled="early || undefined" @click="emit('over')">{{ w.passed }}</Link>
    </div>
  </div>
</template>
