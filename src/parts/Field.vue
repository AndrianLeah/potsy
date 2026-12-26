<script setup lang="ts">
import type { IconName } from "./icons.ts"
import Icon from "./Icon.vue"

defineProps<{ label: string; icon: IconName; /** What is wrong with it, if anything. */ wrong?: string; /** Shows the label above instead of inside. */ above?: boolean }>()
defineOptions({ inheritAttrs: false })
const value = defineModel<string>({ required: true })
</script>

<template>
  <div :class="$attrs.class">
    <span v-if="above" class="above" aria-hidden="true">{{ label }}</span>
    <label :class="{ filled: value, wrong }">
      <Icon :name="icon" />
      <input v-bind="{ ...$attrs, class: undefined }" v-model="value" :aria-label="label" :placeholder="above ? '' : label" :aria-invalid="wrong ? true : undefined" />
    </label>
    <p v-if="wrong" class="why" role="alert">{{ wrong }}</p>
  </div>
</template>

<style scoped>
.above { display: block; margin-bottom: var(--space-8); font: var(--strong); }
label { display: flex; align-items: center; gap: var(--space-12); height: 52px; padding: 0 var(--space-16) 0 14px; border-radius: var(--corner); box-shadow: inset 0 0 0 1.5px var(--line); color: var(--ink2); cursor: text; }
label:focus-within, .filled { box-shadow: inset 0 0 0 2px var(--act); }
.wrong { box-shadow: inset 0 0 0 2px var(--bad); }
input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; outline: 0; background: none; font: var(--lead); color: var(--ink); }
input::placeholder { color: var(--ink2); opacity: 1; }
/* the browser's own is blue */
input::-webkit-search-cancel-button { appearance: none; width: 24px; height: 24px; margin-right: -4px; background: currentColor; mask: linear-gradient(45deg, #0000 47%, #000 47% 53%, #0000 53%) center / 13px 13px no-repeat, linear-gradient(-45deg, #0000 47%, #000 47% 53%, #0000 53%) center / 13px 13px no-repeat; }
.why { margin-top: var(--space-8); font: var(--body); color: var(--bad); }
</style>
