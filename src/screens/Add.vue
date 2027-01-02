<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue"
import type { Plant } from "../../shared/types.ts"
import { useRouter } from "vue-router"
import { device } from "../device.ts"
import { useDrop } from "../drop.ts"
import Button from "../parts/Button.vue"
import Camera from "../parts/Camera.vue"
import Group from "../parts/Group.vue"
import Icon from "../parts/Icon.vue"
import OpenFamily from "../parts/OpenFamily.vue"
import Search from "../parts/Search.vue"
import { adding, addPhotos, draft, is, making, photoWrong } from "../store/adding.ts"
import { become, exactly, type Match } from "../store/catalogue.ts"
import { t } from "../words/index.ts"

const router = useRouter(), camera = ref<InstanceType<typeof Camera>>(), album = ref<InstanceType<typeof Camera>>(), name = ref("")
function chosen(files: File[]): void {
  void addPhotos(files)
  void router.push("/add/names")
}
const over = useDrop(chosen)
// what went wrong is said once
onBeforeUnmount(() => { if (!making.value) photoWrong.value = "" })
// others are still without a name
const go = () => router.push(adding.plants.length > 1 || making.value ? "/add/names" : "/add/where")
function found(m: Match): void { is(draft(), m); void go() }
/** The name as it was written; if it is that of a common plant, that is the one. */
function byName(type: Plant["type"] = null): void {
  const written = name.value.trim(), m = exactly(written)
  if (!written) return
  draft({ name: written, type, ...(m && { ...become(m), hint: true }) })
  void go()
}
</script>

<template>
  <div class="page split">
    <div class="head">
      <header class="top"><div><OpenFamily /><h1>{{ t.tabs.add }}</h1><p class="lead">{{ t.addAbout }}</p></div></header>
    </div>
    <div class="half">
      <Button v-if="adding.plants.length" class="part" @click="router.push('/add/names')">{{ t.count.unfinished(adding.plants.length) }}</Button>
      <button v-if="device === 'computer'" type="button" class="drop part" :class="{ over }" @click="album!.open()"><Icon name="pictures" /><b>{{ t.dropHere }}</b><span>{{ t.pickPhotos }}</span></button>
      <template v-else>
        <Button :class="{ part: !adding.plants.length }" :second="adding.plants.length > 0" @click="camera!.open()">{{ t.takePhotos }}</Button>
        <Button second @click="album!.open()">{{ t.choosePhotos }}</Button>
      </template>
      <p v-if="photoWrong" role="alert">{{ photoWrong }}</p>
      <Camera ref="camera" from="camera" @photos="chosen" />
      <Camera ref="album" from="album" @photos="chosen" />
    </div>
    <div class="half">
      <Group :title="t.orName">
        <Search v-model="name" @match="found" @type="byName">
          <Button v-if="name.trim()" second @click="byName()">{{ t.keepName(name.trim()) }}</Button>
        </Search>
      </Group>
    </div>
  </div>
</template>

<style scoped>
.drop { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-8); width: 100%; min-height: 220px; padding: var(--space-16); border: 2px dashed var(--act); border-radius: var(--corner); text-align: center; transition: background .2s; }
.drop .icon { color: var(--act); }
.drop b { font: var(--name); }
.drop span { font: var(--button); color: var(--act); }
.over { background: var(--act2); }
</style>
