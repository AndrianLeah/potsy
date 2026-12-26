<script setup lang="ts">
/** One of a list to choose from: its name and a word about it. */
defineProps<{ title: string; detail?: string }>()
</script>

<template>
  <button type="button"><b>{{ title }}</b><span v-if="detail">{{ detail }}</span></button>
</template>

<style scoped>
/* the words stay on the margin of the page, the mark of the chosen one goes around them */
button { display: block; width: calc(100% + 24px); min-height: 56px; margin-inline: -12px; padding: 9px 12px; border-radius: var(--corner); text-align: left; overflow-wrap: anywhere; }
b { display: block; font: var(--name); }
span { display: block; font: var(--small); color: var(--ink2); }
[aria-checked="true"] { background: var(--act2); box-shadow: inset 0 0 0 1px var(--act); }
</style>
