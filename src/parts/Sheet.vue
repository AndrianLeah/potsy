<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from "vue"
import { t } from "../words/index.ts"
import Tool from "./Tool.vue"

defineProps<{ title: string; /** On a phone on its side it may be wider: what it holds stands in long lines. */ broad?: boolean }>()
const emit = defineEmits<{ close: [] }>(), sheet = ref<HTMLDialogElement>(), id = useId()
onMounted(() => sheet.value!.showModal())
// closed before it goes, so that the finger or the reader finds itself where it was
onBeforeUnmount(() => sheet.value!.close())
</script>

<template>
  <dialog ref="sheet" :class="{ broad }" :aria-labelledby="id" @close="emit('close')" @click.self="emit('close')">
    <div class="page">
      <header><h2 :id="id">{{ title }}</h2><Tool name="close" :label="t.close" @click="emit('close')" /></header>
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
dialog { width: 100%; max-width: var(--wide); max-height: min(85dvh, 720px); margin: auto auto 0; padding: 0; border: 0; border-radius: var(--corner) var(--corner) 0 0; background: var(--ground); color: var(--ink); overscroll-behavior: contain; }
dialog::backdrop { background: var(--shade); }
.page { padding: var(--space-8) var(--space-16) calc(var(--space-24) + env(safe-area-inset-bottom)); }
header { display: flex; align-items: center; justify-content: space-between; gap: var(--space-12); min-height: 44px; }
h2 { font: var(--heading); min-width: 0; overflow-wrap: anywhere; }
@media (min-width: 640px) { dialog { margin: auto; border-radius: var(--corner); } }
@media (min-width: 640px) and (height < 500px) { .broad { max-width: 544px; } }
dialog { animation: up .26s cubic-bezier(.2, .8, .2, 1); }
dialog::backdrop { animation: in .2s; }
@keyframes up { from { transform: translateY(40px); opacity: 0; } }
@keyframes in { from { opacity: 0; } }
</style>
