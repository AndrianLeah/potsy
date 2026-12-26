<script setup lang="ts">
import { justChanged } from "../taps.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Sheet from "./Sheet.vue"

defineProps<{ name: string; detail?: string }>()
const emit = defineEmits<{ yes: []; no: [] }>(), early = justChanged(() => 0, true)
</script>

<template>
  <Sheet :title="t.removeAsk(name)" @close="emit('no')">
    <p>{{ t.removeAbout }}</p>
    <p v-if="detail">{{ detail }}</p>
    <Button type="button" class="yes" :aria-disabled="early || undefined" @click="early || emit('yes')">{{ t.remove }}</Button>
    <Button type="button" second @click="emit('no')">{{ t.keepIt }}</Button>
  </Sheet>
</template>

<style scoped>
.yes { background: var(--bad); color: var(--ground); }
</style>
