<script setup lang="ts">
// How each place of the home suits this plant, by its light: one tap says that it was moved there.
import { computed } from "vue"
import { careOf } from "../../shared/care.ts"
import type { Plant } from "../../shared/types.ts"
import type { Done } from "../store/done.ts"
import { called, movedTo, slowly, spotsOf, verdict } from "../store/light.ts"
import { t } from "../words/index.ts"
import Link from "./Link.vue"
import Row from "./Row.vue"
import Sheet from "./Sheet.vue"

const { plant } = defineProps<{ plant: Plant }>()
defineEmits<{ close: []; done: [what: Done] }>()
const spots = computed(() => spotsOf(plant))
</script>

<template>
  <Sheet :title="t.spots.title" @close="$emit('close')">
    <p>{{ t.spots.wants(t.lights[careOf(plant).light!]) }}</p>
    <p v-if="slowly(plant, spots)">{{ t.spots.slowly }}</p>
    <div>
      <Row v-for="(s, i) in spots" :key="`${s.place.id} ${s.near}`" :icon="s.place.kind" :title="s.place.name" :detail="verdict(s, i === 0)">
        <Link v-if="!s.here" :aria-label="t.pair(t.spots.moved, called(s))" @click="$emit('done', movedTo(plant, s))">{{ t.spots.moved }}</Link>
      </Row>
    </div>
  </Sheet>
</template>
