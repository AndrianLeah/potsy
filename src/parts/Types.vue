<script setup lang="ts">
import { type Plant, TYPES } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import Option from "./Option.vue"

defineProps<{ type?: Plant["type"] }>()
defineEmits<{ choose: [type: Plant["type"]] }>()
const ALL = [...TYPES.map((k) => [k, ...t.types[k]] as const), [null, t.notSure, ""] as const]
</script>

<template>
  <div role="radiogroup" :aria-label="t.typeAsk">
    <Option v-for="[key, name, examples] in ALL" :key="name" role="radio" :aria-checked="type === key" :title="name!" :detail="examples" @click="$emit('choose', key)" />
  </div>
</template>
