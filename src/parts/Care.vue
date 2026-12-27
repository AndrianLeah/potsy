<script setup lang="ts">
// Where this plant is well, and who must stay away from it; how to water and feed it is in Ways. A value is there only if someone wrote it: for the plant, or for the ones closest to it, and then it says so.
import { computed, ref } from "vue"
import { careOf } from "../../shared/care.ts"
import type { Plant } from "../../shared/types.ts"
import { become, typeName } from "../store/catalogue.ts"
import { places, plants, when } from "../store/home.ts"
import { movable } from "../store/light.ts"
import { change } from "../store/sync.ts"
import { said } from "../when.ts"
import { t } from "../words/index.ts"
import Fact from "./Fact.vue"
import Group from "./Group.vue"
import Link from "./Link.vue"
import What from "./What.vue"

const { plant } = defineProps<{ plant: Plant }>(), asked = ref(false)
defineEmits<{ /** Where it would get the right light. */ light: [] }>()
/** So cold that it stays out all winter. */
const HARDY = -15
const care = computed(() => careOf(plant))
const wants = computed(() => { const { light } = care.value; return light && (plant.species || plant.type) ? t.lights[light] : undefined })
const rows = computed((): [string, string][] => {
  const { shelter, pets } = care.value, cats: [string, string] = [t.pets, t.petsIs[pets ?? "unknown"]]
  if (!plant.species && !plant.type) return [cats]
  return [
    [t.cold, shelter <= HARDY ? t.hardy : t.shelterAt(when.degrees(shelter))], cats,
  ]
})
const from = computed(() => {
  const { level, genus } = care.value
  return !plant.species ? t.noWhat : level === "species" ? "" : said(t.noValues, ...(genus ? [t.startGenus(genus)] : plant.type ? [t.startType(typeName(plant.type))] : []))
})
function tell(set: Partial<Plant>): void { asked.value = false; void change({ table: "plant", id: plant.id, set }) }
</script>

<template>
  <Group class="care" :title="t.care">
    <p v-if="from">{{ from }}</p>
    <Link v-if="!plant.species" @click="asked = true">{{ t.whatAsk }}</Link>
    <div class="facts"><Fact v-if="wants" :label="t.light" :value="wants" :go="places.length > 0 && movable(plant)" @click="places.length && movable(plant) && $emit('light')" /><Fact v-for="[label, value] in rows" :key="label" :label="label" :value="value" /></div>
    <What v-if="asked" :type="plant.type" :photo="plant.photo" @close="asked = false" @match="tell(become($event, plant.name, plants.map((p) => p.name)))" @type="tell({ type: $event })" />
  </Group>
</template>
