<script setup lang="ts">
import { RouterLink } from "vue-router"
import type { IconName } from "./icons.ts"
import Avatar from "./Avatar.vue"
import Icon from "./Icon.vue"

defineProps<{ icon?: IconName; /** For a person, or a family: their picture in place of an icon. */ who?: { name: string; picture?: string | null }; title: string; detail?: string; /** Where a tap leads: a page of the app, or one of a website. */ to?: string; href?: string; /** A tap chooses it. */ button?: boolean }>()
</script>

<template>
  <div class="row">
    <component :is="to ? RouterLink : href ? 'a' : button ? 'button' : 'div'" v-bind="to ? { to } : href ? { href, target: '_blank', rel: 'noopener' } : button ? { type: 'button' } : {}" class="open">
      <slot name="picture"><span class="tile"><Icon v-if="icon" :name="icon" /><Avatar v-else-if="who" :name="who.name" :picture="who.picture" /></span></slot>
      <span class="words"><b>{{ title }}</b><span v-if="detail">{{ detail }}</span></span>
    </component>
    <!-- what can be done with it: beside the words, or below them where they would be squeezed -->
    <div v-if="$slots.default" class="act"><slot /></div>
  </div>
</template>

<style scoped>
/* --second: the least width of the quieter of two answers under a photo */
/* the width of what stands before the words: a photo, or less for an icon among icons */
.row { --before: 56px; position: relative; display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--space-12); padding-bottom: var(--space-12); }
@media (min-width: 640px) and (height < 500px) { .row { --before: 44px; } }
.row + .row::before { content: ""; position: absolute; top: 0; left: calc(var(--before) + var(--space-12)); right: 0; height: 1px; background: var(--line); }
/* never narrower than its longest word: what can be done goes below before a name is broken. --least: where the words want more room than that */
/* lit for a moment by what is drawn over the page (src/storm) */
.row[data-warning]::after { content: ""; position: absolute; inset: 0 calc(-1 * var(--space-8)); border-radius: var(--corner); opacity: 0; pointer-events: none; }
.open { flex: 1 1 var(--least, 0px); min-width: auto; max-width: 100%; display: flex; align-items: center; gap: var(--space-12); min-height: 80px; margin-bottom: calc(-1 * var(--space-12)); padding: var(--space-12) 0; text-align: left; }
.act { display: flex; align-items: center; gap: var(--space-8); margin-left: auto; min-height: 44px; }
/* a word shorter than what a finger needs still ends at the edge */
.act > :slotted(button:last-child:not([class])) { text-align: right; }
/* beside the words it stays in their middle; below them, as far from the line as the picture is */
.open + .act { margin-block: var(--space-12) 0; }
.row:where(:has(.tile):not(:has(~ .row .photo))) { --before: 36px; }
.row:where(:has(.tile):not(:has(~ .row .photo))) .open { min-height: 68px; }
.tile { flex: none; display: grid; place-items: center; width: var(--before); height: 36px; color: var(--act); }
/* an icon among icons stands on the margin of the page */
.row:where(:has(.tile):not(:has(~ .row .photo))) .tile { justify-items: start; }
/* no word alone on the last line; only one that is longer than the whole row is broken */
.words { flex: 1; min-width: calc(152px - var(--before)); overflow-wrap: break-word; text-wrap: pretty; }
.words b { display: block; font: var(--name); }
.words span { display: block; font: var(--small); color: var(--ink2); }
@media (min-width: 720px) and (min-height: 500px) {
  :is(.rows, .cards) > .row::before { display: none; }
  /* what can be done is beside the words it is about, not at the far end */
  .row { flex-wrap: nowrap; }
  .open { flex: 0 1 auto; }
  .act { flex: none; margin-left: 0; }
  /* words on two lines would push it to the far end all the same */
  .rows > .row:has(.act) .words { max-width: 272px; }
  .act > :slotted(button:last-child:not([class])) { text-align: left; }
  /* the photo as wide as its place, and all the rest below it */
  .cards > .row:not(.plain) { flex-flow: column; align-items: stretch; gap: var(--space-12); padding: 0; }
  .cards > .row:not(.plain) .open { flex: 1 0 auto; flex-direction: column; align-items: stretch; min-height: 0; margin: 0; padding: 0; }
  .cards > .row:not(.plain) .words { flex: none; }
  .cards > .row:not(.plain) .open > :is(.tile, :deep(.photo)) { width: 100%; height: auto; aspect-ratio: 4 / 3; }
  .cards > .row:not(.plain) .tile { justify-items: center; border-radius: var(--corner); background: var(--act2); }
  .cards > .row:not(.plain) .open > :is(.tile, .photo) > :deep(.icon) { width: 48px; height: 48px; }
  .cards > .row:not(.plain) .open > :is(.tile, .photo) > :deep(.icon path) { stroke-width: 1.2; }
  .cards > .row:not(.plain) .act { flex-wrap: wrap; margin: 0; }
  .cards > .row:not(.plain) .act > :slotted(button.small) { flex: 1 1 auto; background: var(--act2); color: var(--onAct2); text-align: center; }
  .cards > .row:not(.plain) .act > :slotted(button.small.second) { flex: 0 1 auto; min-width: var(--second, 84px); }
}
/* in a list they stand side by side, and need no line between them */
@media (min-width: 720px) { .list .row::before { display: none; } }
@media (min-width: 1160px) and (min-height: 500px) { .rows.two > .row:has(.act) .words { max-width: 380px; } }
</style>
