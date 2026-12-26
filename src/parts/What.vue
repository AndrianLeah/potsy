<script setup lang="ts">
// "What plant is it?": what the photo said, a search, or at least the type.
import { ref } from "vue"
import type { Plant } from "../../shared/types.ts"
import type { Match } from "../store/catalogue.ts"
import { t } from "../words/index.ts"
import Group from "./Group.vue"
import Search from "./Search.vue"
import Sheet from "./Sheet.vue"
import Types from "./Types.vue"

defineProps<{ type: Plant["type"] }>()
defineEmits<{ close: []; match: [plant: Match]; type: [type: Plant["type"]] }>()
const text = ref("")
</script>

<template>
  <Sheet :title="t.whatAsk" @close="$emit('close')">
    <Search v-model="text" @match="$emit('match', $event)" @type="$emit('type', $event)" />
    <Group v-if="!text.trim()" :title="t.orType"><Types :type="type" @choose="$emit('type', $event)" /></Group>
  </Sheet>
</template>
