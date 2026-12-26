<script setup lang="ts">
import { ref } from "vue"
import { onBeforeRouteLeave, useRouter } from "vue-router"
import Button from "../parts/Button.vue"
import Field from "../parts/Field.vue"
import Group from "../parts/Group.vue"
import { adding, addPhotos, draft, making, photoWrong } from "../store/adding.ts"
import { t } from "../words/index.ts"

const router = useRouter(), camera = ref<HTMLInputElement>(), album = ref<HTMLInputElement>(), name = ref("")
function chosen(e: Event): void {
  const files = [...((e.target as HTMLInputElement).files ?? [])]
  if (!files.length) return
  void addPhotos(files)
  void router.push("/add/names")
}
// what went wrong is said once
onBeforeRouteLeave(() => { if (!making.value) photoWrong.value = "" })
function byName(): void {
  if (!name.value.trim()) return
  draft(name.value.trim())
  // others are still without a name
  void router.push(adding.plants.length > 1 ? "/add/names" : "/add/where")
}
</script>

<template>
  <div class="page">
    <h1>{{ t.tabs.add }}</h1>
    <p class="lead">{{ t.addAbout }}</p>
    <input ref="camera" type="file" accept="image/*" capture="environment" hidden @change="chosen" />
    <input ref="album" type="file" accept="image/*" multiple hidden @change="chosen" />
    <Button v-if="adding.plants.length" class="first" @click="router.push('/add/names')">{{ t.count.unfinished(adding.plants.length) }}</Button>
    <Button :class="{ first: !adding.plants.length }" :second="adding.plants.length > 0" @click="camera!.click()">{{ t.takePhotos }}</Button>
    <Button second @click="album!.click()">{{ t.choosePhotos }}</Button>
    <p v-if="photoWrong" role="alert">{{ photoWrong }}</p>
    <Group :title="t.orName">
      <form class="page" @submit.prevent="byName">
        <Field v-model="name" :label="t.plantName" icon="plants" autocomplete="off" maxlength="40" enterkeyhint="next" />
        <Button v-if="name.trim()">{{ t.next }}</Button>
      </form>
    </Group>
  </div>
</template>

<style scoped>
.first { margin-top: var(--space-16); }
form { padding-top: var(--space-4); }
</style>
