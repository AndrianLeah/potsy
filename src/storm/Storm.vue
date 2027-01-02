<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from "vue"
import type { Notice } from "../../shared/notices.ts"
import { calm, move, POP } from "../effects.ts"
import Photo from "../parts/Photo.vue"
import type { Said } from "../store/notices.ts"
import { ok, seen as isSeen } from "../store/shown.ts"
import { t } from "../words/index.ts"
import Actor from "./Actor.vue"
import { light, rowOf } from "./row.ts"
import { play, type Playing } from "./scenes.ts"

// One that fills the screen until someone says Ok: then it goes back into its row, which stays there until it is done.
const { notice, others, day } = defineProps<{ notice: Notice & Partial<Said>; /** Not seen yet either: only their rows light. */ others: Notice[]; day: boolean }>()
const emit = defineEmits<{ end: [] }>(), id = useId()
const box = ref<HTMLDialogElement>(), say = ref<HTMLElement>(), canvas = ref<HTMLCanvasElement>(), going = ref(false), keys = ref(false)
const all = computed(() => notice.plants ?? []), few = computed(() => all.value.slice(0, 3)), more = computed(() => all.value.length - few.value.length)
let playing: Playing | undefined
onMounted(() => {
  // whoever came here with the keys sees at once where they are
  keys.value = document.querySelector(":focus-visible") !== null
  box.value!.showModal()
  playing = play(canvas.value!, notice.kind, { calm: calm(), dark: false, day, say: say.value!, row: () => undefined }, () => {})
  const part = (s: string) => say.value!.querySelector(s), rise = (s: string, delay: number) => { move(part(s), [{ transform: "translateY(24px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay, fill: "backwards" }) }
  move(part(".pot"), [{ transform: "translateY(40px) scale(.3)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520, delay: 320, easing: POP, fill: "backwards" })
  rise(".words", 520); rise(".ok", few.value.length ? 1000 : 760)
  say.value!.querySelectorAll("figure").forEach((f, n) => { move(f, [{ transform: "scale(.4)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 440, delay: 680 + n * 90, easing: POP, fill: "backwards" }) })
})
onBeforeUnmount(() => { playing?.stop(); box.value!.close() })
// another window has the same one, and there they said Ok
watch(() => isSeen(notice), (is) => { if (is && !going.value) box.value!.close() })

function seen(): void {
  if (going.value) return
  // first of all: whoever closes the app now has seen it
  going.value = true; ok(notice); playing?.leave()
  const row = rowOf(notice)?.getBoundingClientRect(), to = row ? `translate(${row.left + row.width / 2 - innerWidth / 2}px, ${row.top + row.height / 2 - innerHeight / 2}px) scale(.18)` : "none"
  const end = () => { light(notice, ...others); box.value?.close() }, flight = move(say.value, [{ transform: "none", opacity: 1 }, { transform: to, opacity: 0 }], { duration: 460, easing: "cubic-bezier(.5, 0, .75, .3)", fill: "forwards" })
  if (flight) flight.finished.then(end, () => {}); else end()
}
</script>

<template>
  <dialog ref="box" class="storm" :class="[notice.kind, { day, going, keys }]" :aria-labelledby="id" :aria-describedby="`${id}do ${id}who`" @close="emit('end')" @keydown="keys = true">
    <div class="tint" />
    <canvas ref="canvas" aria-hidden="true" />
    <div ref="say" class="say">
      <Actor :kind="notice.kind" />
      <div class="words"><h2 :id="id">{{ notice.title }}</h2><p :id="`${id}do`">{{ notice.lead }}</p></div>
      <div v-if="few.length" :id="`${id}who`" class="who" :class="{ many: more }">
        <figure v-for="p in few" :key="p.id"><Photo :id="p.photo" /><figcaption>{{ p.name }}</figcaption></figure>
        <figure v-if="more"><span class="photo more">+{{ more }}</span></figure>
      </div>
      <button class="ok" type="button" autofocus @click="seen">{{ t.ok }}</button>
    </div>
  </dialog>
</template>

<style scoped>
.storm { position: fixed; inset: 0; width: 100%; max-width: none; height: 100%; max-height: none; padding: 0; border: 0; background: none; color: var(--white); overflow: hidden; }
.storm::backdrop { background: none; }
canvas { position: absolute; left: 0; top: 0; pointer-events: none; }
.tint { position: absolute; inset: 0; background: var(--sky); animation: in .45s; transition: opacity .45s; }
.going .tint { opacity: 0; }
@keyframes in { from { opacity: 0; } }
/* safe: where there is more than fits it starts at the top, and scrolls */
.say { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: var(--space-24); padding: max(var(--space-24), env(safe-area-inset-top)) var(--space-24) max(var(--space-24), env(safe-area-inset-bottom)); overflow: hidden auto; text-align: center; }
.going .say { overflow: visible; }
.words { display: flex; flex-direction: column; gap: var(--space-8); align-items: center; max-width: 100%; }
h2 { font: var(--big); letter-spacing: -.01em; overflow-wrap: anywhere; text-wrap: balance; }
p { max-width: 320px; font: var(--lead); text-wrap: balance; }
.who { display: flex; justify-content: center; gap: var(--space-12); }
figure { width: 88px; }
figure .photo { display: grid; place-items: center; width: 88px; height: 88px; border-radius: var(--corner); }
figure :deep(.icon) { width: 40px; height: 40px; }
figcaption { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; margin-top: var(--space-8); font: var(--strong); overflow: hidden; overflow-wrap: anywhere; }
.photo.more { background: #FFFFFF29; font: var(--heading); }
/* four in a line, narrower where the phone is */
.who.many { width: 100%; }
@media (width < 360px) { .who.many { gap: var(--space-8); } }
.many figure { flex: 0 1 72px; min-width: 0; }
.many .photo { width: 100%; height: auto; aspect-ratio: 1; }
.ok { flex: none; width: min(100%, 320px); min-height: 52px; border-radius: var(--corner); background: var(--white); color: var(--on); font: var(--button); }
/* it has the focus from the beginning: the ring is for who uses the keys */
.storm:not(.keys) .ok { outline: none; }
/* a phone on its side: the pot beside the words */
@media (min-width: 560px) and (height < 500px) {
  .say { display: grid; grid-template: "pot words" auto "pot who" auto "pot ok" auto / auto minmax(0, 360px); gap: var(--space-12) var(--space-24); place-content: safe center; justify-items: start; text-align: left; }
  .say > .pot { grid-area: pot; align-self: center; width: 140px; height: 160px; margin-inline: var(--space-24); }
  .words { grid-area: words; align-items: flex-start; gap: var(--space-4); }
  h2 { font: var(--title); }
  .who { grid-area: who; justify-content: flex-start; }
  figure, figure .photo { width: 72px; }
  figure .photo { height: 72px; }
  figcaption { margin-top: var(--space-4); }
  .ok { grid-area: ok; }
}

/* the sky of each, and what is written on the button; by day those of the weather are lighter */
.cold { --sky: linear-gradient(#0B1C37, #163A6B 55%, #0B1C37); --on: #14315C; }
.cold.day { --sky: linear-gradient(#2B5C8C, #3D6E9E 55%, #2F6293); --on: #24507C; }
.chill { --sky: linear-gradient(#171A3D, #353A78 60%, #232659); --on: #2A2E66; }
.chill.day { --sky: linear-gradient(#3A586F, #4E6F85 60%, #3F5F74); --on: #33505F; }
.hail { --sky: linear-gradient(#161D29, #2E3A4C 55%, #1A222F); --on: #22303F; }
.hail.day { --sky: linear-gradient(#33404F, #4F6073 55%, #37475A); --on: #33404F; }
.wind { --sky: linear-gradient(#101F33, #23405A 60%, #14283E); --on: #1A3148; }
.wind.day { --sky: linear-gradient(#1F4A55, #3B7480 60%, #24525D); --on: #1F4A55; }
.heat { --sky: linear-gradient(#CF6F17, #9C420D 34%, #6A250A); --on: #6E270B; }
.leave { --sky: linear-gradient(#0C4257, #17706F 62%, #0F4F4C); --on: #0C4257; }
@media (height < 500px) { .heat { --sky: linear-gradient(#BF620F, #8A390B 34%, #6A250A); } }
</style>
