<script setup lang="ts">
// What there is to do with the crops: each is one tap, and can be taken back as long as this screen is open.
import { ref } from "vue"
import type { Change, Place, Plant } from "../../shared/types.ts"
import { buzz } from "../effects.ts"
import { when } from "../store/home.ts"
import { outdoors, potIn, type Task } from "../store/garden.ts"
import { change } from "../store/sync.ts"
import { justChanged } from "../taps.ts"
import { first } from "../when.ts"
import { t } from "../words/index.ts"
import Group from "./Group.vue"
import Link from "./Link.vue"
import Option from "./Option.vue"
import Photo from "./Photo.vue"
import Row from "./Row.vue"
import Sheet from "./Sheet.vue"

const { own } = defineProps<{ tasks: readonly Task[]; /** Written above them. */ title?: string; /** On the page of this plant: its name is already there. */ own?: boolean; /** There are others in the slot. */ more?: boolean }>()
interface Done { plant: Plant; said: string; back: Change[] }
const done = ref<Done[]>([]), asked = ref<Plant>(), early = justChanged(() => done.value.length)
const say = (plant: string, kind: string): [Change, Change] => { const id = crypto.randomUUID(); return [{ table: "answer", id, add: true, set: { plant, kind, at: Date.now() } }, { table: "answer", id, set: { undone: 1 } }] }
function tapped(k: Task): void {
  if (early.value) return
  if (k.what === "pick") { buzz(12); const [is, not] = say(k.plant.id, "harvested"); done.value.push({ plant: k.plant, said: t.picked, back: [not] }); void change(is) }
  else if (outdoors.value.length > 1) asked.value = k.plant
  else moveTo(k.plant, outdoors.value[0])
}
function moveTo(plant: Plant, place: Place | undefined): void {
  asked.value = undefined
  buzz(12)
  const [is, not] = say(plant.id, "planted"), pot = place ? potIn(place) : "large"
  done.value.push({ plant, said: t.planted, back: [not, { table: "plant", id: plant.id, set: { pot: plant.pot, place: plant.place } }] })
  void change(is, { table: "plant", id: plant.id, set: { pot, place: place?.id ?? plant.place } })
}
function undo(d: Done): void { if (early.value) return; buzz(6); done.value = done.value.filter((x) => x !== d); void change(...d.back) }
const what = (k: Task) => (k.what === "pick" ? first(t.stages.ready) : k.cold === undefined ? t.moveOut : t.waitCold(when.degrees(k.cold)))
/** "To be moved out, 12 plants". */
const about = (k: Task) => (own || !k.plant.amount ? what(k) : t.pair(what(k), k.plant.amount))
</script>

<template>
  <component :is="title ? Group : 'div'" v-if="done.length || tasks.length || more" :title="title">
    <Row v-for="d in done" :key="d.plant.id" icon="plants" :title="own ? d.said : d.plant.name" :detail="own ? undefined : d.said"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, d.plant.name)" @click="undo(d)">{{ t.undo }}</Link></Row>
    <Row v-for="k in tasks" :key="k.plant.id" :icon="own ? 'plants' : undefined" :title="own ? about(k) : k.plant.name" :detail="own ? undefined : about(k)" :to="own ? undefined : `/plant/${k.plant.id}`">
      <template v-if="!own" #picture><Photo :id="k.plant.photo" :of="k.plant.id" /></template>
      <Link v-if="k.cold === undefined" :aria-disabled="early || undefined" :aria-label="t.pair(k.what === 'pick' ? t.picked : t.planted, k.plant.name)" @click="tapped(k)">{{ k.what === "pick" ? t.picked : t.planted }}</Link>
    </Row>
    <slot />
    <Sheet v-if="asked" :title="t.place" @close="asked = undefined">
      <Option v-for="p in outdoors" :key="p.id" :title="p.name" :detail="t.kinds[p.kind]" @click="moveTo(asked!, p)" />
    </Sheet>
  </component>
</template>
