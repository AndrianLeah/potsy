<script setup lang="ts">
// Almost any plant, by the first letters of its name. The common ones at once, the others as soon as they arrive.
import { computed, onBeforeUnmount, ref, watch } from "vue"
import type { Plant } from "../../shared/types.ts"
import { about, find, type Match, more, near } from "../store/catalogue.ts"
import { t } from "../words/index.ts"
import Field from "./Field.vue"
import Link from "./Link.vue"
import Option from "./Option.vue"
import Types from "./Types.vue"

defineEmits<{ match: [plant: Match]; type: [type: Plant["type"]] }>()
const text = defineModel<string>({ default: "" })
const all = ref<Match[]>(), failed = ref(false), open = ref(false)
let soon = 0
watch(text, (now) => {
  clearTimeout(soon); all.value = undefined
  if (more(now)) soon = window.setTimeout(() => {
    // the answers may come in another order than the questions
    find(now).then((found) => { if (text.value === now) { all.value = found; failed.value = false } }, () => { if (text.value === now) { all.value = near(now); failed.value = true } })
  }, 250)
  else failed.value = false
})
onBeforeUnmount(() => { clearTimeout(soon) })
const found = computed(() => all.value ?? near(text.value))
/** Looked for everywhere, and it is not there. */
const none = computed(() => all.value?.length === 0)
</script>

<template>
  <div>
    <Field v-model="text" :label="t.searchName" icon="search" type="search" enterkeyhint="search" autocomplete="off" maxlength="40" />
    <div v-if="found.length" class="found"><Option v-for="m in found" :key="m.species" :title="m.name" :detail="about(m)" @click="$emit('match', m)" /></div>
    <p v-if="failed" role="status">{{ t.onlyCommon }}</p>
    <div class="own"><slot /></div>
    <p v-if="none" role="status">{{ t.notFound }}</p>
    <template v-if="none"><Link v-if="!open" type="button" @click="open = true">{{ t.typeAsk }}</Link><Types v-else @choose="$emit('type', $event)" /></template>
  </div>
</template>

<style scoped>
.found { margin-top: var(--space-8); }
.found > button { border-radius: 0; }
.found > button + button { background: linear-gradient(var(--line) 0 0) 12px 0 / calc(100% - 24px) 1px no-repeat; }
.own:not(:empty) { margin-top: var(--space-12); }
p { margin: var(--space-12) 0 var(--space-4); }
</style>
