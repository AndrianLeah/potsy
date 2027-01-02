<script setup lang="ts">
// The cure is over: is it better? The photo of then and one of now say it. If not, on to the next cause, without asking again what was seen.
import { computed, ref } from "vue"
import type { Case } from "../../../shared/trouble.ts"
import type { Plant } from "../../../shared/types.ts"
import { mayTake } from "../../store/growth.ts"
import { when } from "../../store/home.ts"
import { again, photosOfCase } from "../../store/problem.ts"
import { useSend } from "../../store/send.ts"
import { change } from "../../store/sync.ts"
import { today } from "../../store/today.ts"
import { dayOf, sinceText } from "../../store/trouble.ts"
import { first } from "../../when.ts"
import { t, troubles } from "../../words/index.ts"
import Bar from "../Bar.vue"
import Button from "../Button.vue"
import Camera from "../Camera.vue"
import Link from "../Link.vue"
import Photo from "../Photo.vue"

const { plant, is } = defineProps<{ plant: Plant; parent: string; is: Case; early: boolean }>()
const emit = defineEmits<{ over: []; same: [worse: boolean] }>(), w = troubles.value!
const pair = computed(() => photosOfCase(plant.id, is)), now = computed(() => pair.value.now)
/** One taken only today says nothing of how it was. */
const then = computed(() => (pair.value.then && dayOf(pair.value.then.at) < today.value ? pair.value.then : undefined))
const camera = ref<InstanceType<typeof Camera>>()
let files: File[] = []
const { wrong, busy, send: keep } = useSend(async () => { const done = await again(plant, is, files[0]!); await change(...done.is) })
function shoot(): void { if (!busy.value) camera.value!.open() }
</script>

<template>
  <div class="page" :class="then ? 'beside better' : 'aside'">
    <Bar :to="parent" />
    <div class="head">
      <h1>{{ w.isBetter(plant.name) }}</h1>
      <p class="lead">{{ sinceText(is) }}</p>
      <p>{{ w.newLeaves }}</p>
    </div>
    <div v-if="then" class="picture part">
      <div class="shot"><Photo :id="then.id" large /><p><b>{{ first(when.date(dayOf(then.at))) }}</b><span v-if="dayOf(then.at) === dayOf(is.at)">{{ w.began }}</span></p></div>
      <div class="shot">
        <Photo v-if="now" :id="now.id" large />
        <button v-else type="button" class="empty" :aria-disabled="busy || undefined" @click="shoot"><Photo :id="null" large><span>{{ t.month.take }}</span></Photo></button>
        <b>{{ t.tabs.today }}</b><Link v-if="now && mayTake(now)" :aria-disabled="busy || undefined" @click="shoot">{{ w.retake }}</Link>
      </div>
      <p v-if="wrong" role="alert">{{ wrong }}</p>
      <Camera ref="camera" from="camera" @photos="files = $event; keep()" />
    </div>
    <div class="half">
      <Button class="part" :aria-disabled="early || undefined" @click="emit('over')">{{ w.better }}</Button>
      <Button second :aria-disabled="early || undefined" @click="emit('same', false)">{{ w.same }}</Button>
      <Button second :aria-disabled="early || undefined" @click="emit('same', true)">{{ w.worse }}</Button>
    </div>
  </div>
</template>

<style scoped>
.picture { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-12); }
.picture > p { grid-column: 1 / -1; }
/* the photo, and under it its day with what can be done */
.shot { display: grid; grid-template: auto minmax(44px, auto) / minmax(0, 1fr) auto; align-content: start; column-gap: var(--space-8); row-gap: var(--space-8); font: var(--small); color: var(--ink2); }
.shot > :first-child { grid-column: 1 / -1; }
.shot > :is(b, p) { align-self: center; }
.shot b { display: block; font: var(--name); color: var(--ink); }
.shot > b + button { text-align: right; }
.shot .photo.large { height: auto; aspect-ratio: 3 / 4; }
.empty { border-radius: var(--corner); }
.empty .photo { place-content: center; font: var(--button); }
/* a phone on its side: both whole on the screen, with what can be done */
@media (min-width: 720px) and (height < 500px) {
  .shot .photo.large { aspect-ratio: auto; height: calc(100dvh - 140px); }
  .shot span:not(.photo, .photo *) { display: none; }
}
@media (min-width: 720px) and (min-height: 500px) {
  .shot .photo.large { aspect-ratio: 4 / 3; }
  main > .page.better > .half { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; margin-top: var(--space-12); }
  .better > .half > * { margin: 0; }
}
@media (min-width: 1000px) and (min-height: 500px) and (orientation: landscape) {
  main > .page.better { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
  .shot .photo.large { aspect-ratio: auto; height: calc(100dvh - 240px); max-height: 640px; }
  main > .page.better > .half { grid-template-columns: minmax(0, 1fr); }
}
</style>
