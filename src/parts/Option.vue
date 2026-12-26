<script setup lang="ts">
/** One of a list to choose from: its name and a word about it. */
defineProps<{ title: string; detail?: string }>()
</script>

<template>
  <button type="button"><b>{{ title }}</b><span v-if="detail">{{ detail }}</span></button>
</template>

<style scoped>
button { display: block; width: 100%; min-height: 56px; padding: 9px 12px; border-radius: var(--corner); text-align: left; overflow-wrap: anywhere; }
b { display: block; font: var(--name); }
span { display: block; font: var(--small); color: var(--ink2); }
[aria-checked="true"] { background: var(--act2); box-shadow: inset 0 0 0 2px var(--act); }
</style>
