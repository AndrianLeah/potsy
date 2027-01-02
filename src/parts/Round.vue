<script setup lang="ts">
// Time to look for insects: nothing found, or on which plant, and from there to what to do.
import { ref } from "vue"
import { useRouter } from "vue-router"
import { useDone } from "../store/done.ts"
import { plants } from "../store/home.ts"
import { looked, toLook } from "../store/round.ts"
import { t } from "../words/index.ts"
import Link from "./Link.vue"
import Photo from "./Photo.vue"
import Row from "./Row.vue"
import Sheet from "./Sheet.vue"

const { done, early, tell, undo } = useDone(), asked = ref(false), router = useRouter()
function found(plant: string): void { asked.value = false; tell(looked()); void router.push({ path: `/today/${plant}/help`, query: { part: "insects" } }) }
</script>

<template>
  <Row v-for="d in done" :key="d.key" :icon="d.icon" :title="d.text"><Link :aria-disabled="early || undefined" @click="undo(d)">{{ t.undo }}</Link></Row>
  <Row v-if="toLook && !done.length" data-warning="bugs" icon="insect" :title="t.round.title" :detail="t.round.about"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.round.found, t.round.title)" @click="early || (asked = true)">{{ t.round.found }}</Link><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.done, t.round.title)" @click="tell(looked())">{{ t.done }}</Link></Row>
  <Sheet v-if="asked" :title="t.round.which" @close="asked = false">
    <div><Row v-for="p in plants" :key="p.id" button :title="p.name" @click="found(p.id)"><template #picture><Photo :id="p.photo" /></template></Row></div>
  </Sheet>
</template>
