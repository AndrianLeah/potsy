<script setup lang="ts">
import { computed, ref } from "vue"
import { useRouter } from "vue-router"
import Button from "../parts/Button.vue"
import Camera from "../parts/Camera.vue"
import Field from "../parts/Field.vue"
import Group from "../parts/Group.vue"
import PlantRow from "../parts/PlantRow.vue"
import Pot from "../parts/Pot.vue"
import Row from "../parts/Row.vue"
import { addPhotos } from "../store/adding.ts"
import { places, plants, plantsIn, unknown } from "../store/home.ts"
import { saved } from "../store/keep.ts"
import { failing, online } from "../store/sync.ts"
import { t } from "../words/index.ts"

const router = useRouter(), camera = ref<InstanceType<typeof Camera>>(), sought = ref("")
/** Without accents and capitals: "caffe" finds "Caffè". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
const groups = computed(() => {
  const word = plain(sought.value.trim())
  return [...places.value.map((p) => [p.id, p.name] as const), ["", places.value.length ? t.noPlace : ""] as const]
    .map(([id, name]) => ({ id, name, plants: (plantsIn.value.get(id) ?? []).filter((p) => plain(p.name).includes(word)) })).filter((g) => g.plants.length)
})
const used = computed(() => places.value.filter((p) => plantsIn.value.has(p.id)).length)
function photographed(files: File[]): void { void addPhotos(files); void router.push("/add/names") }
</script>

<template>
  <div class="page">
    <header>
      <div>
        <h1>{{ t.tabs.plants }}</h1>
        <p v-if="plants.length" class="lead">{{ used ? t.count.inPlaces(plants.length, used) : t.count.plants(plants.length) }}</p>
        <p v-else-if="!unknown" class="lead">{{ t.noPlants }}</p>
      </div>
      <Pot v-if="!plants.length && !unknown" :step="0" />
    </header>
    <Row v-if="!online || failing" icon="offline" :title="online ? t.serverDown : t.offlineNow" :detail="!saved ? t.keepOpen : online ? t.goesLater : t.offlineGo" />
    <template v-if="plants.length">
      <!-- a short list is quicker to look at than to search -->
      <Field v-if="plants.length > 7" v-model="sought" :label="t.searchMine" icon="search" type="search" enterkeyhint="search" autocomplete="off" />
      <Group v-for="g in groups" :key="g.id" :title="g.name"><PlantRow v-for="p in g.plants" :key="p.id" :plant="p" /></Group>
      <p v-if="!groups.length" role="status">{{ t.noneFound }}</p>
    </template>
    <template v-else-if="!unknown">
      <p class="lead">{{ t.firstDay }}</p>
      <Camera ref="camera" from="camera" @photos="photographed" />
      <Button @click="camera!.open()">{{ t.photograph }}</Button>
      <Button second @click="router.push('/add')">{{ t.byName }}</Button>
    </template>
  </div>
</template>

<style scoped>
header { display: flex; align-items: flex-end; justify-content: space-between; }
.lead { font: var(--lead); color: var(--ink2); }
.page > .lead { margin: var(--space-12) 0 var(--space-8); }
</style>
