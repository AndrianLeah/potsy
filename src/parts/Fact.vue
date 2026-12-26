<script setup lang="ts">
import Icon from "./Icon.vue"

defineProps<{ label: string; value: string; /** Still to do or to say: the value is quieter. */ open?: boolean; /** A tap changes it. */ go?: boolean }>()
</script>

<template>
  <component :is="go ? 'button' : 'div'" :type="go ? 'button' : undefined" class="fact"><span>{{ label }}</span><b :class="{ open }">{{ value }}<Icon v-if="go" name="go" /></b></component>
</template>

<style scoped>
.fact { display: flex; align-items: center; justify-content: space-between; gap: var(--space-12); width: 100%; min-height: 34px; padding: 6px 0; font: var(--body); color: var(--ink2); text-align: left; }
b { flex: none; display: flex; align-items: center; justify-content: flex-end; gap: var(--space-4); max-width: 62%; font: var(--body); color: var(--ink); text-align: right; overflow-wrap: anywhere; }
button.fact { min-height: 48px; }
.open { color: var(--ink2); }
b .icon { width: 22px; height: 22px; margin-right: -5px; color: var(--ink2); }
</style>
