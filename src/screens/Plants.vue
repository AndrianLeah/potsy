<script setup lang="ts">
import { computed, ref } from "vue"
import Connection from "../parts/Connection.vue"
import Field from "../parts/Field.vue"
import FirstDay from "../parts/FirstDay.vue"
import Group from "../parts/Group.vue"
import PlantRow from "../parts/PlantRow.vue"
import Pot from "../parts/Pot.vue"
import Row from "../parts/Row.vue"
import { overText, pastIn } from "../store/garden.ts"
import { binned, places, plants, plantsIn, unknown } from "../store/home.ts"
import { session } from "../store/session.ts"
import { t } from "../words/index.ts"

const sought = ref("")
/** Without accents and capitals: "caffe" finds "Caffè". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
const groups = computed(() => {
  const word = plain(sought.value.trim())
  return [...places.value.map((p) => [p.id, p.name] as const), ["", places.value.length ? t.noPlace : ""] as const]
    .map(([id, name]) => ({ id, name, plants: (plantsIn.value.get(id) ?? []).filter((p) => plain(p.name).includes(word)) })).filter((g) => g.plants.length)
})
/** Those of a place are on its page. */
const lost = computed(() => pastIn(""))
const used = computed(() => places.value.filter((p) => plantsIn.value.has(p.id)).length)
</script>

<template>
  <div class="page pairs">
    <header class="top">
      <div>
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
      <Group v-for="g in groups" :key="g.id" :title="g.name"><PlantRow v-for="p in g.plants" :key="p.id" :plant="p" /></Group>
      <p v-if="!groups.length" role="status">{{ t.noneFound }}</p>
    </template>
    <FirstDay v-else-if="!unknown" />
    <Group v-if="lost.length" :title="t.pastHere"><PlantRow v-for="p in lost" :key="p.id" :plant="p" :detail="overText(p)" /></Group>
    <Row v-if="binned.length && session.me?.role === 'adult'" icon="bin" :title="t.bin" :detail="t.count.plants(binned.length)" to="/bin" />
  </div>
</template>
