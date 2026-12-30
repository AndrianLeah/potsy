<script setup lang="ts">
import { computed, ref, watch } from "vue"
import Choice from "../parts/Choice.vue"
import Connection from "../parts/Connection.vue"
import Field from "../parts/Field.vue"
import FirstDay from "../parts/FirstDay.vue"
import Group from "../parts/Group.vue"
import OpenFamily from "../parts/OpenFamily.vue"
import PlantRow from "../parts/PlantRow.vue"
import Pot from "../parts/Pot.vue"
import Row from "../parts/Row.vue"
import { overText, pastIn } from "../store/garden.ts"
import { binned, places, plants, plantsIn, unknown, when } from "../store/home.ts"
import { session } from "../store/session.ts"
import { looks, today } from "../store/today.ts"
import { wide } from "../wide.ts"
import { t } from "../words/index.ts"

const sought = ref("")
/** Without accents and capitals: "caffe" finds "Caffè". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
const groups = computed(() => {
  const word = plain(sought.value.trim())
  return [...places.value.map((p) => [p.id, p.name] as const), ["", places.value.length ? t.noPlace : ""] as const]
    .map(([id, name]) => ({ id, name, plants: (plantsIn.value.get(id) ?? []).filter((p) => plain(p.name).includes(word)) })).filter((g) => g.plants.length)
})
/** Where it is wide they are all one grid, and a tap leaves only those of a place: "*" for all, "" for those without one. */
const ALL = "*", chosen = ref(ALL)
const filled = computed(() => [...places.value.filter((p) => plantsIn.value.has(p.id)).map((p) => [p.id, p.name] as const), ...(plantsIn.value.has("") ? [["", t.noPlace] as const] : [])])
// someone else may take that place away meanwhile
const only = computed({ get: () => (filled.value.some(([id]) => id === chosen.value) ? chosen.value : ALL), set: (id: string) => { chosen.value = id } })
// what is sought is found wherever it is
watch(sought, () => { chosen.value = ALL })
const grid = computed(() => groups.value.filter((g) => only.value === ALL || g.id === only.value).flatMap((g) => g.plants.map((plant) => ({ plant, detail: t.pair(g.name || t.noPlace, when.on(looks.value.get(plant.id)!.due, today.value)[0]) }))))
/** Those of a place are on its page. */
const lost = computed(() => pastIn(""))
const used = computed(() => places.value.filter((p) => plantsIn.value.has(p.id)).length)
</script>

<template>
  <div class="page pairs" :class="{ full: plants.length }">
    <header class="top">
      <div>
        <OpenFamily />
        <h1>{{ t.tabs.plants }}</h1>
        <p v-if="plants.length" class="lead">{{ used ? t.count.inPlaces(plants.length, used) : t.count.plants(plants.length) }}</p>
        <p v-else-if="!unknown" class="lead">{{ t.noPlants }}</p>
      </div>
      <Pot v-if="!plants.length && !unknown" :step="0" />
    </header>
    <Connection />
    <template v-if="plants.length">
      <!-- a short list is quicker to look at than to search -->
      <Field v-if="plants.length > 7" v-model="sought" class="field" :label="t.searchMine" icon="search" type="search" enterkeyhint="search" autocomplete="off" />
      <template v-if="wide">
        <Choice v-if="filled.length > 1" v-model="only" class="part" :label="t.place" :options="[[ALL, t.allPlants], ...filled]" />
        <div class="cards part"><PlantRow v-for="{ plant, detail } in grid" :key="plant.id" :plant="plant" :detail="detail" /></div>
      </template>
      <Group v-for="g in groups" v-else :key="g.id" :title="g.name"><PlantRow v-for="p in g.plants" :key="p.id" :plant="p" /></Group>
      <p v-if="!groups.length" role="status">{{ t.noneFound }}</p>
    </template>
    <FirstDay v-else-if="!unknown" />
    <Group v-if="lost.length" class="cards" :title="t.pastHere"><PlantRow v-for="p in lost" :key="p.id" :plant="p" :detail="overText(p)" /></Group>
    <Row v-if="binned.length && session.me?.role === 'adult'" icon="bin" :title="t.bin" :detail="t.count.plants(binned.length)" to="/bin" />
  </div>
</template>

<style scoped>
@media (min-width: 720px) and (min-height: 500px) {
  /* the search at the end of the line of the title */
  .full { position: relative; }
  .full > .field { position: absolute; top: 0; right: 0; width: min(384px, 44%); }
}
</style>
