<script setup lang="ts">
import { computed, nextTick, ref } from "vue"
import type { Change } from "../../shared/types.ts"
import { buzz, middle, move, nap, POP, type Point, water } from "../effects.ts"
import { lastWater, type Mark as Kind, now, when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { session } from "../store/session.ts"
import { change } from "../store/sync.ts"
import { LIKELY, type Look, today } from "../store/today.ts"
import { justChanged } from "../taps.ts"
import { first } from "../when.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Link from "./Link.vue"
import Mark from "./Mark.vue"
import Photo from "./Photo.vue"
import Row from "./Row.vue"

const { look } = defineProps<{ look: Look }>(), row = ref<InstanceType<typeof Row>>()
const said = computed(() => look.said), who = computed(() => (said.value && said.value.member !== session.me?.id ? house.member.get(said.value.member)?.name : undefined))
const early = justChanged(() => said.value?.id)
const detail = computed(() => {
  if (!said.value) return look.chance >= LIKELY ? t.likely : t.maybe
  if (said.value.kind === "moist") return t.checkOn(...when.on(look.due, today.value))
  return who.value ? t.pair(t.did.watered, who.value) : now.value - said.value.at < 3_600_000 ? t.wateredNow : first(lastWater(look.plant.id))
})
const box = () => row.value?.$el as HTMLElement | undefined

/** What moves once an answer is written and on the screen. Without a finger the drop falls from above, after `wait`: the whole place was answered in one tap. */
function show(kind: Kind, finger?: Point, wait = 0): void {
  const photo = box()?.querySelector(".photo")
  // whoever tapped may be on another screen by now
  if (!photo) return
  if (kind === "watered") { const p = middle(photo); void water(finger ?? { x: p.x, y: p.y - 70 }, photo, wait) } else nap(photo)
  move(box()!.querySelector(".act button"), [{ transform: "scale(.86)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, easing: POP })
}
defineExpose({ show })
/** Writes it at once. Whoever moves with the keyboard finds the next button under their fingers. */
async function write(what: Change, next: string): Promise<void> {
  const held = box()?.contains(document.activeElement)
  void change(what)
  await nextTick()
  if (held) box()?.querySelector<HTMLElement>(next)?.focus({ preventScroll: true })
}
async function tapped(kind: Kind, e: Event): Promise<void> {
  if (early.value) return
  buzz(12)
  // read before the button goes
  const finger = middle(e.currentTarget as Element)
  await write({ table: "answer", id: crypto.randomUUID(), add: true, set: { plant: look.plant.id, kind, at: Date.now() } }, ".act button")
  show(kind, finger)
}
function undo(): void {
  if (early.value || !said.value) return
  buzz(6)
  void write({ table: "answer", id: said.value.id, set: { undone: 1 } }, ".act button:last-child")
}
</script>

<template>
  <Row ref="row" :title="look.plant.name" :detail="detail" :to="`/plant/${look.plant.id}`">
    <template #picture><Photo :id="look.plant.photo" :of="look.plant.id"><Mark v-if="said" :kind="said.kind === 'moist' ? 'moist' : 'watered'" /></Photo></template>
    <Link v-if="said" :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, look.plant.name)" @click="undo">{{ t.undo }}</Link>
    <template v-else>
      <Button small second :aria-disabled="early || undefined" :aria-label="t.pair(t.moist, look.plant.name)" @click="tapped('moist', $event)">{{ t.did.moist }}</Button>
      <Button small :aria-disabled="early || undefined" :aria-label="t.pair(t.watered, look.plant.name)" @click="tapped('watered', $event)">{{ t.watered }}</Button>
    </template>
  </Row>
</template>
