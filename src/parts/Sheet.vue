<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from "vue"
import { t } from "../words/index.ts"
import Icon from "./Icon.vue"

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>(), sheet = ref<HTMLDialogElement>(), id = useId()
onMounted(() => sheet.value!.showModal())
// closed before it goes, so that the finger or the reader finds itself where it was
onBeforeUnmount(() => sheet.value!.close())
</script>

<template>
  <dialog ref="sheet" :aria-labelledby="id" @close="emit('close')" @click.self="emit('close')">
    <div class="page">
      <header><h2 :id="id">{{ title }}</h2><button type="button" :aria-label="t.close" @click="emit('close')"><Icon name="close" /></button></header>
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
dialog { width: 100%; max-width: 430px; max-height: min(85dvh, 720px); margin: auto auto 0; padding: 0; border: 0; border-radius: var(--corner) var(--corner) 0 0; background: var(--ground); color: var(--ink); overscroll-behavior: contain; }
dialog::backdrop { background: var(--shade); }
.page { padding: var(--space-8) var(--space-16) calc(var(--space-24) + env(safe-area-inset-bottom)); }
header { display: flex; align-items: center; justify-content: space-between; gap: var(--space-12); min-height: 52px; }
h2 { font: var(--heading); min-width: 0; overflow-wrap: anywhere; }
header button { flex: none; display: grid; place-items: center; width: 44px; height: 44px; margin-right: -9px; color: var(--ink2); }
@media (min-width: 700px) { dialog { margin: auto; border-radius: var(--corner); } }
@media (prefers-reduced-motion: no-preference) {
  dialog { animation: up .26s cubic-bezier(.2, .8, .2, 1); }
  dialog::backdrop { animation: in .2s; }
  @keyframes up { from { transform: translateY(40px); opacity: 0; } }
  @keyframes in { from { opacity: 0; } }
}
</style>
