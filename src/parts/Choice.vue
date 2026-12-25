<script setup lang="ts" generic="T extends string">
defineProps<{ label: string; options: readonly (readonly [T, string])[] }>()
const value = defineModel<T>({ required: true })
</script>

<template>
  <div role="radiogroup" :aria-label="label">
    <button v-for="[key, text] in options" :key="key" type="button" role="radio" :aria-checked="value === key" @click="value = key">{{ text }}</button>
  </div>
</template>

<style scoped>
div { display: flex; flex-wrap: wrap; gap: var(--space-8); }
button { min-height: 44px; padding: var(--space-8) 14px; border-radius: var(--corner); box-shadow: inset 0 0 0 1.5px var(--line); font: var(--strong); }
[aria-checked="true"] { box-shadow: inset 0 0 0 2px var(--act); background: var(--act2); color: var(--onAct2); }
</style>
