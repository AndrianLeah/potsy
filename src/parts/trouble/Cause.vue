<script setup lang="ts">
/** What a trouble may be: how likely it is, why the app thinks so, and the check that tells it from the others. */
import { troubles } from "../../words/index.ts"

defineProps<{ title?: string; level?: string; likeliest?: boolean; why?: string; sure: string; matters?: string }>()
const w = troubles.value!
</script>

<template>
  <section>
    <h2 v-if="title">{{ title }}</h2>
    <p v-if="level" class="level" :class="{ likeliest, under: title }">{{ level }}</p>
    <dl>
      <div v-if="why"><dt>{{ w.why }}</dt><dd>{{ why }}</dd></div>
      <div><dt>{{ w.sure }}</dt><dd>{{ sure }}</dd></div>
      <div v-if="matters"><dt>{{ w.matters }}</dt><dd>{{ matters }}</dd></div>
    </dl>
    <slot />
  </section>
</template>

<style scoped>
section, dl { display: flex; flex-direction: column; gap: var(--space-12); min-width: 0; }
dl, dd { margin: 0; }
h2 { font: var(--heading); overflow-wrap: anywhere; }
.level { margin: 0; font: var(--small); }
.level.under { margin-top: calc(-1 * var(--space-12)); }
.level.likeliest { color: var(--act); }
dt { font: var(--small); color: var(--ink2); }
dd { font: var(--body); overflow-wrap: break-word; text-wrap: pretty; }
section > button:not([class]) { align-self: flex-start; }
</style>
