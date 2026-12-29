<script setup lang="ts">
// What there is to do with the crops: each is one tap, and can be taken back as long as this screen is open.
import { ref } from "vue"
import type { Place, Plant } from "../../shared/types.ts"
import { type Done, say, useDone } from "../store/done.ts"
import { when } from "../store/home.ts"
import { outdoors, potIn, type Task } from "../store/garden.ts"
import { first } from "../when.ts"
import { t } from "../words/index.ts"
import Group from "./Group.vue"
import Link from "./Link.vue"
import Option from "./Option.vue"
import Photo from "./Photo.vue"
import Row from "./Row.vue"
import Sheet from "./Sheet.vue"

const { own } = defineProps<{ tasks: readonly Task[]; /** Written above them. */ title?: string; /** On the page of this plant: its name is already there. */ own?: boolean; /** There are others in the slot. */ more?: boolean }>()
const { done, early, tell, undo } = useDone<Done & { plant: Plant }>(), asked = ref<Plant>()
function tapped(k: Task): void {
  if (early.value) return
  if (k.what === "pick") { const [is, back] = say(k.plant.id, "harvested"); tell({ key: k.plant.id, icon: "plants", plant: k.plant, text: t.picked, is: [is], back: [back] }) }
  else if (outdoors.value.length > 1) asked.value = k.plant
  else moveTo(k.plant, outdoors.value[0])
}
function moveTo(plant: Plant, place: Place | undefined): void {
  asked.value = undefined
  const [is, back] = say(plant.id, "planted"), pot = place ? potIn(place) : "large", to = place?.id ?? plant.place
  tell({ key: plant.id, icon: "plants", plant, text: t.planted, is: [is, { table: "plant", id: plant.id, set: { pot, place: to, ...(plant.near && to !== plant.place && { near: null }) } }], back: [back, { table: "plant", id: plant.id, set: { pot: plant.pot, place: plant.place, ...(plant.near && to !== plant.place && { near: plant.near }) } }] })
}
const what = (k: Task) => (k.what === "pick" ? first(t.stages.ready) : k.cold === undefined ? t.moveOut : t.waitCold(when.degrees(k.cold)))
/** "To be moved out, 12 plants". */
const about = (k: Task) => (own || !k.plant.amount ? what(k) : t.pair(what(k), k.plant.amount))
</script>

<template>
  <component :is="title ? Group : 'div'" v-if="done.length || tasks.length || more" :title="title">
    <Row v-for="d in done" :key="d.plant.id" :icon="d.icon" :title="own ? d.text : d.plant.name" :detail="own ? undefined : d.text"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, d.plant.name)" @click="undo(d)">{{ t.undo }}</Link></Row>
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
