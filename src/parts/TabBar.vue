<script setup lang="ts">
import { RouterLink } from "vue-router"
import { buzz } from "../effects.ts"
import { play } from "../moves.ts"
import { wide } from "../wide.ts"
import { t } from "../words/index.ts"
import Icon from "./Icon.vue"

defineProps<{ on: "today" | "plants" | "home" | "add" }>()
const TABS = [["today", "/"], ["plants", "/plants"], ["home", "/home"], ["add", "/add"]] as const
function tapped(e: MouseEvent, name: (typeof TABS)[number][0]): void { buzz(6); play(name, e.currentTarget as Element) }
</script>

<template>
  <nav>
    <div>
      <b v-if="wide">Potsy</b>
      <RouterLink v-for="[name, to] in TABS" :key="name" :to="to" :aria-current="on === name ? 'page' : undefined" @click="tapped($event, name)"><Icon :name="name" />{{ t.tabs[name] }}</RouterLink>
    </div>
  </nav>
</template>

<style scoped>
nav { position: fixed; z-index: 1; left: 0; right: 0; bottom: 0; padding: var(--space-4) 0 calc(var(--space-4) + env(safe-area-inset-bottom)); background: var(--ground); box-shadow: inset 0 1px 0 var(--line); }
div { display: flex; max-width: var(--wide); margin: auto; }
a { flex: 1 1 0; min-width: 0; min-height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-4); color: var(--ink2); font: var(--tab); text-align: center; transition: color .2s; }
[aria-current] { color: var(--act); }
@media (min-width: 640px) {
  nav { right: auto; top: 0; display: grid; align-items: center; width: calc(var(--rail) + env(safe-area-inset-left)); padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom) env(safe-area-inset-left); box-shadow: inset -1px 0 0 var(--line); }
  div { flex-direction: column; gap: var(--space-12); width: 100%; }
  a { flex: none; }
}
@media (min-width: 1100px) {
  nav { align-items: start; width: calc(var(--menu) + env(safe-area-inset-left)); padding-block: var(--space-24); }
  div { gap: var(--space-4); margin: 0; padding-inline: var(--space-12); }
  b { padding: 0 var(--space-12) var(--space-12); font: var(--heading); }
  a { flex-direction: row; justify-content: flex-start; gap: var(--space-12); min-height: 48px; padding: var(--space-4) var(--space-12); border-radius: var(--corner); font: var(--button); text-align: left; }
  [aria-current] { background: var(--act2); color: var(--onAct2); }
  [aria-current] .icon { color: var(--act); }
}
</style>
