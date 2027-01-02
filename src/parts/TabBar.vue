<script setup lang="ts">
import { RouterLink } from "vue-router"
import { buzz } from "../effects.ts"
import { play } from "../moves.ts"
import { wide } from "../wide.ts"
import { t } from "../words/index.ts"
import Icon from "./Icon.vue"
import Mascot from "./Mascot.vue"
import OpenFamily from "./OpenFamily.vue"

defineProps<{ on: "today" | "plants" | "home" | "add" }>()
const TABS = [["today", "/"], ["plants", "/plants"], ["home", "/home"], ["add", "/add"]] as const
function tapped(e: MouseEvent, name: (typeof TABS)[number][0]): void { buzz(6); play(name, e.currentTarget as Element) }
</script>

<template>
  <nav>
    <div>
      <b v-if="wide"><Mascot />Potsy</b>
      <OpenFamily bar />
      <RouterLink v-for="[name, to] in TABS" :key="name" :to="to" :aria-current="on === name ? 'page' : undefined" @click="tapped($event, name)"><Icon :name="name" />{{ t.tabs[name] }}</RouterLink>
    </div>
  </nav>
</template>

<style scoped>
nav { position: fixed; z-index: 1; left: 0; right: 0; bottom: 0; padding: var(--space-4) 0 calc(var(--space-4) + env(safe-area-inset-bottom)); background: var(--ground); box-shadow: inset 0 1px 0 var(--line); }
div { display: flex; max-width: var(--wide); margin: auto; }
a { flex: 1 1 0; min-width: 0; min-height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-4); color: var(--ink2); font: var(--tab); text-align: center; transition: color .2s; }
[aria-current] { color: var(--act); }
@media (min-width: 640px) and (height < 500px) {
  nav { right: auto; top: 0; display: grid; align-items: center; width: calc(var(--rail) + env(safe-area-inset-left)); padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom) env(safe-area-inset-left); box-shadow: inset -1px 0 0 var(--line); }
  div { flex-direction: column; gap: var(--space-12); width: 100%; }
  a { flex: none; }
}
@media (min-width: 720px) and (min-height: 500px) {
  nav { top: 0; bottom: auto; padding: env(safe-area-inset-top) 0 0; box-shadow: inset 0 -1px 0 var(--line); }
  div { align-items: center; gap: var(--space-4); height: var(--tabs); max-width: calc(var(--broad) + 2 * var(--space-24)); padding-inline: max(var(--space-24), env(safe-area-inset-left)) max(var(--space-24), env(safe-area-inset-right)); }
  b { display: flex; align-items: center; gap: var(--space-8); margin-right: var(--space-16); font: var(--heading); }
  .mascot { width: 32px; height: 32px; }
  a { flex: none; flex-direction: row; gap: var(--space-8); min-height: 44px; padding-inline: var(--space-12) var(--space-16); border-radius: var(--corner); font: var(--button); }
  a:last-child { margin-left: auto; }
  a:last-child, [aria-current] { background: var(--act2); color: var(--onAct2); }
  :is(a:last-child, [aria-current]) .icon { color: var(--act); }
}
/* the name of a family has what the words of the menu leave it: on a tablet upright they stand closer */
@media (min-width: 720px) and (max-width: 899px) and (min-height: 500px) { a { padding-inline: var(--space-8) var(--space-12); } }
</style>
