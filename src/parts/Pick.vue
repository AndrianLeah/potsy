<script setup lang="ts">
/** One of many short words: the phone's own list. */
defineProps<{ label: string; options: readonly (readonly [string, string])[]; value: string }>()
defineEmits<{ pick: [value: string] }>()
</script>

<template>
  <label>{{ label }}<select :value="value" @change="$emit('pick', ($event.target as HTMLSelectElement).value)"><option v-for="[key, text] in options" :key="key" :value="key">{{ text }}</option></select></label>
</template>

<style scoped>
label { display: flex; align-items: center; justify-content: space-between; gap: var(--space-12); min-height: 52px; font: var(--body); color: var(--ink2); }
select { min-width: 0; max-width: 60%; min-height: 44px; padding: 0 var(--space-12); border: 0; border-radius: var(--corner); background: var(--act2); color: var(--onAct2); font: var(--strong); }
</style>
