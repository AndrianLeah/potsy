<script setup lang="ts">
import { ref } from "vue"
import type { Plant } from "../../shared/types.ts"
import { onBeforeRouteLeave, useRouter } from "vue-router"
import Button from "../parts/Button.vue"
import Camera from "../parts/Camera.vue"
import Group from "../parts/Group.vue"
import Search from "../parts/Search.vue"
import { adding, addPhotos, draft, is, making, photoWrong } from "../store/adding.ts"
import { exactly, type Match } from "../store/catalogue.ts"
import { t } from "../words/index.ts"

const router = useRouter(), camera = ref<InstanceType<typeof Camera>>(), album = ref<InstanceType<typeof Camera>>(), name = ref("")
function chosen(files: File[]): void {
  void addPhotos(files)
  void router.push("/add/names")
}
// what went wrong is said once
onBeforeRouteLeave(() => { if (!making.value) photoWrong.value = "" })
// others are still without a name
const go = () => router.push(adding.plants.length > 1 || making.value ? "/add/names" : "/add/where")
function found(m: Match): void { is(draft(), m); void go() }
/** The name as it was written; if it is that of a common plant, that is the one. */
function byName(type: Plant["type"] = null): void {
  const written = name.value.trim(), m = exactly(written)
  if (!written) return
  draft({ name: written, type, ...(m && { species: m.species, type: m.type }) })
  void go()
}
</script>

<template>
  <div class="page">
    <h1>{{ t.tabs.add }}</h1>
    <p class="lead">{{ t.addAbout }}</p>
    <Camera ref="camera" from="camera" @photos="chosen" />
    <Camera ref="album" from="album" @photos="chosen" />
    <Button v-if="adding.plants.length" class="first" @click="router.push('/add/names')">{{ t.count.unfinished(adding.plants.length) }}</Button>
    <Button :class="{ first: !adding.plants.length }" :second="adding.plants.length > 0" @click="camera!.open()">{{ t.takePhotos }}</Button>
    <Button second @click="album!.open()">{{ t.choosePhotos }}</Button>
    <p v-if="photoWrong" role="alert">{{ photoWrong }}</p>
    <Group :title="t.orName">
      <form class="page" @submit.prevent="byName()">
        <Search v-model="name" @match="found" @type="byName">
          <Button v-if="name.trim()" second>{{ t.keepName(name.trim()) }}</Button>
        </Search>
      </form>
    </Group>
  </div>
</template>

<style scoped>
.first { margin-top: var(--space-16); }
form { padding-top: var(--space-4); }
</style>
