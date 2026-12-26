<script setup lang="ts">
import { RouterLink } from "vue-router"
import type { IconName } from "./icons.ts"
import Icon from "./Icon.vue"

defineProps<{ icon?: IconName; /** For a person: the first letter of the name in place of an icon. */ letter?: string; title: string; detail?: string; /** Where a tap leads. */ to?: string }>()
</script>

<template>
  <component :is="to ? RouterLink : 'div'" :to="to" class="row">
    <slot name="picture"><span class="tile"><Icon v-if="icon" :name="icon" /><b v-else>{{ letter }}</b></span></slot>
    <span class="words"><b>{{ title }}</b><span v-if="detail">{{ detail }}</span></span>
    <slot />
  </component>
</template>

<style scoped>
.row { position: relative; display: flex; align-items: center; gap: var(--space-12); min-height: 80px; padding: 10px 0; }
.row + .row::before { content: ""; position: absolute; top: 0; left: 72px; right: 0; height: 1px; background: var(--line); }
.tile { flex: none; display: grid; place-items: center; width: 60px; height: 60px; border-radius: var(--corner); background: var(--act2); color: var(--act); }
.tile b { font: var(--heading); color: var(--onAct2); }
.words { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.words b { display: block; font: var(--name); }
.words span { display: block; font: var(--small); color: var(--ink2); }
</style>
