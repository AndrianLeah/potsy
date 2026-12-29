<script setup lang="ts">
// Where this plant is well, and who must stay away from it; how to water and feed it is in Ways. A value is there only if someone wrote it: for the plant, or for the ones closest to it, and then it says so.
import { computed } from "vue"
import { careOf } from "../../shared/care.ts"
import { rankOf } from "../../shared/species.ts"
import type { Plant } from "../../shared/types.ts"
import { typeName } from "../store/catalogue.ts"
import { places, when } from "../store/home.ts"
import { movable } from "../store/light.ts"
import { said } from "../when.ts"
import { t } from "../words/index.ts"
import Fact from "./Fact.vue"
import Group from "./Group.vue"

const { plant } = defineProps<{ plant: Plant }>()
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
/** By its scientific name: the one on top of the page is the family's own, and no guide is looked up by it. */
const from = computed(() => {
  const { level, genus } = care.value, { species } = plant
  return !species ? t.noWhat : level === "species" ? "" : said(rankOf(species) === "species" ? t.noValues(species) : t.noWhat, ...(genus ? [t.startGenus(genus)] : plant.type ? [t.startType(typeName(plant.type))] : []))
})
</script>

<template>
  <Group class="care" :title="t.care">
    <p v-if="from">{{ from }}</p>
    <div class="facts"><Fact v-if="wants" :label="t.light" :value="wants" :go="places.length > 0 && movable(plant)" @click="places.length && movable(plant) && $emit('light')" /><Fact v-for="[label, value] in rows" :key="label" :label="label" :value="value" /></div>
  </Group>
</template>
