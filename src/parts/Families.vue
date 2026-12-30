<script setup lang="ts">
import { useRouter } from "vue-router"
import { families, lookAtOthers, nameOf, states } from "../store/families.ts"
import { open } from "../store/open.ts"
import { changeFamily } from "../store/sync.ts"
import { left } from "../store/today.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Option from "./Option.vue"
import Sheet from "./Sheet.vue"

const emit = defineEmits<{ close: [] }>(), router = useRouter()
void lookAtOthers()
/** Its line is there before its words are. */
function about(family: string): string {
  const state = family === open ? left.value : states.get(family) ?? "asked"
  if (typeof state === "number") return state ? t.count.toCheck(state) : t.noneThirsty
  return state === "waits" ? t.families.waits : state === "never" ? t.families.never : "\u00a0"
}
function choose(family: string): void { if (family === open) emit("close"); else void changeFamily(family) }
</script>

<template>
  <Sheet :title="t.families.yours" @close="emit('close')">
    <div role="radiogroup" :aria-label="t.families.yours">
      <Option v-for="f in families" :key="f.id" role="radio" :aria-checked="f.id === open" :disabled="states.get(f.id) === 'never'" :title="nameOf(f)" :detail="about(f.id)" @click="choose(f.id)" />
    </div>
    <Button type="button" second @click="router.push('/family/new')">{{ t.families.add }}</Button>
  </Sheet>
</template>

<style scoped>
[disabled] { opacity: .6; }
</style>
