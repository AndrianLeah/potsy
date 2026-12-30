<script setup lang="ts">
import { families, lookAtOthers, nameOf, states } from "../store/families.ts"
import { open } from "../store/open.ts"
import { useSend } from "../store/send.ts"
import { changeFamily } from "../store/sync.ts"
import { left } from "../store/today.ts"
import { t } from "../words/index.ts"
import MoreFamilies from "./MoreFamilies.vue"
import Option from "./Option.vue"
import Sheet from "./Sheet.vue"

const emit = defineEmits<{ close: [] }>()
void lookAtOthers()
/** Its line is there before its words are. */
function about(family: string): string {
  const state = family === open ? left.value : states.get(family) ?? "asked"
  if (typeof state === "number") return state ? t.count.toCheck(state) : t.noneThirsty
  return state === "waits" ? t.families.waits : state === "never" ? t.families.never : "\u00a0"
}
let next = open
const { wrong, send } = useSend(() => changeFamily(next))
function choose(family: string): void { next = family; if (family === open) emit("close"); else void send() }
</script>

<template>
  <Sheet :title="t.families.yours" @close="emit('close')">
    <div role="radiogroup" :aria-label="t.families.yours">
      <Option v-for="f in families" :key="f.id" role="radio" :aria-checked="f.id === open" :disabled="states.get(f.id) === 'never'" :title="nameOf(f)" :detail="about(f.id)" @click="choose(f.id)" />
    </div>
    <p v-if="wrong" role="alert">{{ wrong }}</p>
    <MoreFamilies />
  </Sheet>
</template>

<style scoped>
[disabled] { opacity: .6; }
</style>
