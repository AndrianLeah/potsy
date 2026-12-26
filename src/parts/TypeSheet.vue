<script setup lang="ts">
import { type Plant, TYPES } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import Sheet from "./Sheet.vue"

defineProps<{ type: Plant["type"] }>()
defineEmits<{ close: []; choose: [type: Plant["type"]] }>()
const ALL = [...TYPES.map((k) => [k, ...t.types[k]] as const), [null, t.notSure, ""] as const]
</script>

<template>
  <Sheet :title="t.typeAsk" @close="$emit('close')">
    <div role="radiogroup" :aria-label="t.typeAsk">
      <button v-for="[key, name, examples] in ALL" :key="name" type="button" role="radio" :aria-checked="type === key" @click="$emit('choose', key)"><b>{{ name }}</b><span v-if="examples">{{ examples }}</span></button>
    </div>
  </Sheet>
</template>

<style scoped>
button { display: block; width: 100%; min-height: 56px; padding: 9px 12px; border-radius: var(--corner); text-align: left; }
b { display: block; font: var(--name); }
span { display: block; font: var(--small); color: var(--ink2); }
[aria-checked="true"] { background: var(--act2); box-shadow: inset 0 0 0 2px var(--act); }
</style>
