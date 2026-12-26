<script setup lang="ts">
import { goBack } from "../router.ts"
import { t } from "../words/index.ts"
import Link from "./Link.vue"
import Tool from "./Tool.vue"

defineProps<{ /** The screen above this one. */ to: string; action?: string }>()
defineEmits<{ action: [] }>()
</script>

<template>
  <div class="bar">
    <Tool name="back" :label="t.back" @click="goBack(to)" />
    <Link v-if="action" type="button" @click="$emit('action')">{{ action }}</Link>
  </div>
</template>

<style scoped>
.bar { display: flex; justify-content: space-between; margin: calc(-1 * var(--space-12)) 0 calc(-1 * var(--space-4)); }
.bar > :nth-child(2) { text-align: right; }
</style>
