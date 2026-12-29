<script setup lang="ts">
// Where this plant is well, and who must stay away from it; how to water and feed it is in Ways. A value is there only if someone wrote it: for the plant, or for the ones closest to it, and then it says so.
import { computed, ref } from "vue"
import { shelterOf } from "../../shared/base.ts"
import { careOf } from "../../shared/care.ts"
import { rankOf } from "../../shared/species.ts"
import { type Near, NEARS, type Plant } from "../../shared/types.ts"
import { typeName } from "../store/catalogue.ts"
import { placeOf, places, when } from "../store/home.ts"
import { movable } from "../store/light.ts"
import { change } from "../store/sync.ts"
import { said } from "../when.ts"
import { t } from "../words/index.ts"
import Basis from "./Basis.vue"
import Choice from "./Choice.vue"
import Fact from "./Fact.vue"
import Group from "./Group.vue"
import Link from "./Link.vue"
import Sheet from "./Sheet.vue"

const { plant } = defineProps<{ plant: Plant }>()
defineEmits<{ /** Where it would get the right light. */ light: [] }>()
/** So cold that it stays out all winter. */
const HARDY = -15
const care = computed(() => careOf(plant))
const wants = computed(() => { const { light } = care.value; return light && (plant.species || plant.type) ? t.lights[light] : undefined })
const rows = computed((): [string, string][] => {
  const { pets } = care.value, shelter = shelterOf(plant), cats: [string, string] = [t.pets, t.petsIs[pets ?? "unknown"]]
  if (!plant.species && !plant.type) return [cats]
  return [
    [t.cold, shelter <= HARDY ? t.hardy : t.shelterAt(when.degrees(shelter))], cats,
  ]
})
/** By its scientific name: the one on top of the page is the family's own, and no guide is looked up by it. */
const from = computed(() => {
  const { level, genus, family } = care.value, { species } = plant
  return !species ? t.noWhat : level === "species" ? "" : said(rankOf(species) === "species" ? t.noValues(species) : t.noWhat, ...(genus ? [t.startGenus(genus)] : family ? [t.startFamily(family)] : plant.type ? [t.startType(typeName(plant.type))] : []))
})
/** Only the light of a window falls off with the distance, and only a pot can be moved. */
const inRoom = computed(() => { const p = placeOf(plant); return p?.kind === "room" && p.faces !== null && movable(plant) })
const asked = ref<"near" | "sources">(), nears = [...NEARS.map((n) => [n, t.near[n]] as const), ["", t.notSure] as const]
function stands(near: Near | ""): void { asked.value = undefined; void change({ table: "plant", id: plant.id, set: { near: near || null } }) }
</script>

<template>
  <Group class="care" :title="t.care">
    <p v-if="from">{{ from }}</p>
    <div class="facts"><Fact v-if="wants" :label="t.light" :value="wants" :go="places.length > 0 && movable(plant)" @click="places.length && movable(plant) && $emit('light')" /><Fact v-if="inRoom" go :label="t.near.ask" :value="plant.near ? t.near[plant.near] : t.notSure" :open="!plant.near" @click="asked = 'near'" /><Fact v-for="[label, value] in rows" :key="label" :label="label" :value="value" /></div>
    <Link v-if="plant.species || plant.type" @click="asked = 'sources'">{{ t.sources }}</Link>
    <Basis v-if="asked === 'sources'" :plant="plant" @close="asked = undefined" />
    <Sheet v-if="asked === 'near'" :title="t.near.ask" @close="asked = undefined"><Choice :label="t.near.ask" :options="nears" :model-value="plant.near ?? ''" @update:model-value="stands" /></Sheet>
  </Group>
</template>
