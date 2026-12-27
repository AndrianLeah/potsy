<script setup lang="ts">
import { computed } from "vue"
import { RouterLink } from "vue-router"
import type { IconName } from "./icons.ts"
import { shown } from "../wide.ts"
import Icon from "./Icon.vue"

const { to } = defineProps<{ icon?: IconName; /** For a person: the first letter of the name in place of an icon. */ letter?: string; title: string; detail?: string; /** Where a tap leads: a page of the app, or one of a website. */ to?: string; href?: string; /** A tap chooses it. */ button?: boolean }>()
/** Its page is open beside the list, or one that belongs to it. */
const open = computed(() => to !== undefined && (shown.value === to || shown.value.startsWith(`${to}/`)))
</script>

<template>
  <div class="row" :class="{ shown: open }">
    <component :is="to ? RouterLink : href ? 'a' : button ? 'button' : 'div'" v-bind="to ? { to } : href ? { href, target: '_blank', rel: 'noopener' } : button ? { type: 'button' } : {}" class="open">
      <slot name="picture"><span class="tile"><Icon v-if="icon" :name="icon" /><b v-else>{{ letter }}</b></span></slot>
      <span class="words"><b>{{ title }}</b><span v-if="detail">{{ detail }}</span></span>
    </component>
    <!-- what can be done with it: beside the words, or below them where they would be squeezed -->
    <div v-if="$slots.default" class="act"><slot /></div>
  </div>
</template>

<style scoped>
/* the width of what stands before the words: a photo, or less for an icon among icons */
.row { --before: 56px; position: relative; display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--space-12); padding-bottom: var(--space-12); }
.row + .row::before { content: ""; position: absolute; top: 0; left: calc(var(--before) + var(--space-12)); right: 0; height: 1px; background: var(--line); }
/* beside the list its page is open: the colour goes a little beyond the words, which stay on the margin */
.shown::after { content: ""; position: absolute; z-index: -1; inset: 0 calc(-1 * var(--space-12)); border-radius: var(--corner); background: var(--act2); }
.open { flex: 1 1 0; min-width: min(100%, 164px); display: flex; align-items: center; gap: var(--space-12); min-height: 80px; margin-bottom: calc(-1 * var(--space-12)); padding: var(--space-12) 0; text-align: left; }
.act { display: flex; align-items: center; gap: var(--space-8); margin-left: auto; min-height: 44px; }
/* a word shorter than what a finger needs still ends at the edge */
.act > :slotted(button:last-child:not([class])) { text-align: right; }
/* beside the words it stays in their middle; below them, as far from the line as the picture is */
.open + .act { margin-block: var(--space-12) 0; }
.row:has(.tile):not(:has(~ .row .photo)) { --before: 36px; }
.row:has(.tile):not(:has(~ .row .photo)) .open { min-height: 68px; }
.tile { flex: none; display: grid; place-items: center; width: var(--before); height: 36px; color: var(--act); }
/* an icon among icons stands on the margin of the page */
.row:has(.tile):not(:has(~ .row .photo)) .tile { justify-items: start; }
.tile b { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--act2); font: var(--strong); color: var(--onAct2); }
/* no word alone on the last line */
.words { flex: 1; min-width: 0; overflow-wrap: anywhere; text-wrap: pretty; }
.words b { display: block; font: var(--name); }
.words span { display: block; font: var(--small); color: var(--ink2); }
</style>
