<script setup lang="ts">
import Icon from "./Icon.vue"
import type { IconName } from "./icons.ts"

/** A button that is only an icon. */
defineProps<{ name: IconName; label: string }>()
</script>

<template>
  <button type="button" :aria-label="label"><Icon :name="name" /></button>
</template>

<style scoped>
button { flex: none; display: grid; place-items: center; width: 44px; height: 44px; color: var(--ink2); }
/* the drawing on the margin of the page, not the empty edge around it */
button:first-child { margin-left: calc(-1 * var(--space-16)); }
button:last-child:not(:first-child) { margin-right: calc(-1 * var(--space-16)); }
</style>
