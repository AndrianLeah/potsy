<script setup lang="ts">
import type { Plant } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import Sheet from "./Sheet.vue"
import Types from "./Types.vue"

defineProps<{ type: Plant["type"] }>()
defineEmits<{ close: []; choose: [type: Plant["type"]] }>()
</script>

<template>
  <Sheet :title="t.typeAsk" @close="$emit('close')"><Types :type="type" @choose="$emit('choose', $event)" /></Sheet>
</template>
