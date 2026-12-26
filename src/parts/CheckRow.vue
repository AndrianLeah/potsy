<script setup lang="ts">
import { computed, nextTick, ref } from "vue"
import { buzz, middle, move, nap, POP, type Point, water } from "../effects.ts"
import { lastWater, type Mark as Kind, markOf, now, when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { session } from "../store/session.ts"
import { change } from "../store/sync.ts"
import { LIKELY, type Look, today } from "../store/today.ts"
import { first } from "../when.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Link from "./Link.vue"
import Mark from "./Mark.vue"
import Photo from "./Photo.vue"
import Row from "./Row.vue"

const { look } = defineProps<{ look: Look }>(), row = ref<InstanceType<typeof Row>>(), early = ref(false)
const said = computed(() => look.said), who = computed(() => (said.value && said.value.member !== session.me?.id ? house.member.get(said.value.member)?.name : undefined))
const detail = computed(() => {
  if (!said.value) return look.chance >= LIKELY ? t.likely : t.maybe
  if (said.value.kind === "moist") return t.checkOn(...when.on(look.due, today.value))
  return who.value ? t.pair(t.did.watered, who.value) : now.value - said.value.at < 3_600_000 ? t.wateredNow : first(lastWater(look.plant.id))
})
const box = () => row.value!.$el as HTMLElement

/** The answer is written first: what moves comes after. `finger` is missing when the whole place was answered in one tap. */
async function answer(kind: Kind, finger?: Point): Promise<void> {
  const held = box().contains(document.activeElement)
  early.value = true; setTimeout(() => { early.value = false }, 500)
  void change({ table: "answer", id: crypto.randomUUID(), add: true, set: { plant: look.plant.id, kind: finger ? kind : "all", at: Date.now() } })
  await nextTick()
  const photo = box().querySelector(".photo"), undone = box().querySelector<HTMLElement>(".act button")
  if (held) undone?.focus({ preventScroll: true })
  if (!photo) return
  if (kind === "watered") { const p = middle(photo); void water(finger ?? { x: p.x, y: p.y - 70 }, photo) } else nap(photo)
  move(undone, [{ transform: "scale(.86)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, easing: POP })
}
defineExpose({ answer })
function tapped(kind: Kind, e: Event): void { buzz(12); void answer(kind, middle(e.currentTarget as Element)) }
async function undo(): Promise<void> {
  // it appears under the finger that has just answered: a double tap must not take the answer back
  if (early.value || !said.value) return
  buzz(6)
  const held = box().contains(document.activeElement)
  void change({ table: "answer", id: said.value.id, set: { undone: 1 } })
  await nextTick()
  if (held) box().querySelector<HTMLElement>(".act button:last-child")?.focus({ preventScroll: true })
}
</script>

<template>
  <Row ref="row" :title="look.plant.name" :detail="detail" :to="`/plant/${look.plant.id}`">
    <template #picture><Photo :id="look.plant.photo" :of="look.plant.id"><Mark v-if="said" :kind="markOf(look.plant.id) ?? 'watered'" /></Photo></template>
    <Link v-if="said" :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, look.plant.name)" @click="undo">{{ t.undo }}</Link>
    <template v-else>
      <Button small second :aria-label="t.pair(t.moist, look.plant.name)" @click="tapped('moist', $event)">{{ t.did.moist }}</Button>
      <Button small :aria-label="t.pair(t.watered, look.plant.name)" @click="tapped('watered', $event)">{{ t.watered }}</Button>
    </template>
  </Row>
</template>
