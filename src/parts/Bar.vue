<script setup lang="ts">
import { goBack } from "../router.ts"
import { t } from "../words/index.ts"
import Icon from "./Icon.vue"
import Link from "./Link.vue"

defineProps<{ /** The screen above this one. */ to: string; action?: string }>()
defineEmits<{ action: [] }>()
</script>

<template>
  <div class="bar">
    <button type="button" :aria-label="t.back" @click="goBack(to)"><Icon name="back" /></button>
    <Link v-if="action" type="button" @click="$emit('action')">{{ action }}</Link>
  </div>
</template>

<style scoped>
.bar { display: flex; justify-content: space-between; margin: -12px 0 -4px -10px; }
.bar > :first-child { display: grid; place-items: center; width: 44px; height: 44px; color: var(--ink); }
.bar > :nth-child(2) { text-align: right; }
</style>
