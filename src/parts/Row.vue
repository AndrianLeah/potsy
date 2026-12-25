<script setup lang="ts">
import type { ICONS } from "./icons.ts"
import Icon from "./Icon.vue"

defineProps<{ icon: keyof typeof ICONS; title: string; detail?: string }>()
</script>

<template>
  <div class="row">
    <span class="tile"><Icon :name="icon" /></span>
    <div><b>{{ title }}</b><span v-if="detail">{{ detail }}</span></div>
    <slot />
  </div>
</template>

<style scoped>
.row { position: relative; display: flex; align-items: center; gap: var(--space-12); min-height: 80px; padding: 10px 0; }
.row + .row::before { content: ""; position: absolute; top: 0; left: 72px; right: 0; height: 1px; background: var(--line); }
.tile { flex: none; display: grid; place-items: center; width: 60px; height: 60px; border-radius: var(--corner); background: var(--act2); color: var(--act); }
div > div { flex: 1; min-width: 0; }
b { display: block; font: var(--name); }
div > div > span { display: block; font: var(--small); color: var(--ink2); }
</style>
