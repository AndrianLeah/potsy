<script setup lang="ts">
import Link from "./Link.vue"

defineProps<{ title: string; action?: string }>()
defineEmits<{ action: [] }>()
</script>

<template>
  <section>
    <header><h2>{{ title }}</h2><Link v-if="action" type="button" @click="$emit('action')">{{ action }}</Link></header>
    <slot />
  </section>
</template>

<style scoped>
section { margin-top: var(--space-12); }
header { display: flex; align-items: center; justify-content: space-between; gap: var(--space-12); min-height: 44px; }
/* a word narrower than a finger still ends where the page does */
header > button { text-align: right; }
h2 { font: var(--heading); min-width: 0; overflow-wrap: anywhere; }
@media (min-width: 720px) and (min-height: 500px) { header { justify-content: flex-start; } }
</style>
