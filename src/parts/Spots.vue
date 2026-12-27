<script setup lang="ts">
// How each place of the home suits this plant, by its light: one tap says that it was moved there.
import { careOf } from "../../shared/care.ts"
import type { Plant } from "../../shared/types.ts"
import type { Done } from "../store/done.ts"
import { movedTo, spotsOf, verdict } from "../store/light.ts"
import { t } from "../words/index.ts"
import Link from "./Link.vue"
import Row from "./Row.vue"
import Sheet from "./Sheet.vue"

defineProps<{ plant: Plant }>()
defineEmits<{ close: []; done: [what: Done] }>()
</script>

<template>
  <Sheet :title="t.spots.title" @close="$emit('close')">
    <p>{{ t.spots.wants(t.lights[careOf(plant).light!]) }}</p>
    <div>
      <Row v-for="(s, i) in spotsOf(plant)" :key="s.place.id" :icon="s.place.kind" :title="s.place.name" :detail="verdict(s, i === 0)">
        <Link v-if="!s.here" :aria-label="t.pair(t.spots.moved, s.place.name)" @click="$emit('done', movedTo(plant, s.place))">{{ t.spots.moved }}</Link>
      </Row>
    </div>
  </Sheet>
</template>
