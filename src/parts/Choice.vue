<script setup lang="ts" generic="T extends string">
defineProps<{ label: string; options: readonly (readonly [T, string])[]; /** One more, which leads somewhere instead of being chosen. */ more?: string }>()
defineEmits<{ more: [] }>()
const value = defineModel<T>({ required: true })
</script>

<template>
  <div role="radiogroup" :aria-label="label">
    <button v-for="[key, text] in options" :key="key" type="button" role="radio" :aria-checked="value === key" @click="value = key">{{ text }}</button>
    <button v-if="more" type="button" class="more" @click="$emit('more')">{{ more }}</button>
  </div>
</template>

<style scoped>
div { display: flex; flex-wrap: wrap; gap: var(--space-8); }
button { min-width: 44px; min-height: 44px; padding: var(--space-8) var(--space-12); border-radius: var(--corner); box-shadow: inset 0 0 0 1px var(--line); font: var(--body); }
.more { box-shadow: none; background: var(--act2); color: var(--onAct2); }
[aria-checked="true"] { box-shadow: inset 0 0 0 1px var(--act); background: var(--act2); color: var(--onAct2); }
</style>
