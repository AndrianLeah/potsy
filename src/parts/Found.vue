<script setup lang="ts">
// Something is on a leaf: on which plant, when there are several.
import { ref } from "vue"
import type { Plant } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import Link from "./Link.vue"
import Photo from "./Photo.vue"
import Row from "./Row.vue"
import Sheet from "./Sheet.vue"

defineOptions({ inheritAttrs: false })
const { plants } = defineProps<{ plants: readonly Plant[] }>()
const emit = defineEmits<{ on: [plant: string] }>()
const asked = ref(false)
function choose(plant: string): void { asked.value = false; emit("on", plant) }
</script>

<template>
  <Link v-bind="$attrs" @click="plants.length > 1 ? (asked = true) : choose(plants[0]!.id)"><slot /></Link>
  <Sheet v-if="asked" :title="t.round.which" @close="asked = false">
    <div><Row v-for="p in plants" :key="p.id" button :title="p.name" @click="choose(p.id)"><template #picture><Photo :id="p.photo" /></template></Row></div>
  </Sheet>
</template>
