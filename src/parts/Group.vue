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
h2 { font: var(--heading); min-width: 0; overflow-wrap: anywhere; }
</style>
