<script setup lang="ts">
/** In a sheet: a few words, and what there is to say about them. */
defineProps<{ title: string; text?: string }>()
</script>

<template>
  <p><b>{{ title }}</b>{{ text }}</p>
</template>

<style scoped>
b { display: block; font: var(--strong); color: var(--ink); }
</style>
