<script setup lang="ts">
// A warning of the weather, or of a new plant: what to do, and that it was done, for everyone.
import { useRouter } from "vue-router"
import { buzz } from "../effects.ts"
import type { Warned } from "../store/notices.ts"
import { change } from "../store/sync.ts"
import { t } from "../words/index.ts"
import Found from "./Found.vue"
import Link from "./Link.vue"
import Row from "./Row.vue"

const { is } = defineProps<{ is: Warned }>(), router = useRouter()
function done(): void { buzz(12); void change(...is.done!()) }
function found(plant: string): void { done(); void router.push({ path: `/today/${plant}/help`, query: is.found!.part ? { part: is.found!.part } : {} }) }
</script>

<template>
  <Row :data-warning="is.kind" :icon="is.icon" :title="is.title" :detail="is.detail">
    <template v-if="is.done" #default>
      <Found v-if="is.found" :plants="is.plants" :aria-label="t.pair(is.found.say, is.title)" @on="found">{{ is.found.say }}</Found>
      <Link :aria-label="is.kind === 'cold' || is.kind === 'chill' ? undefined : t.pair(t.done, is.title)" @click="done">{{ t.done }}</Link>
    </template>
  </Row>
</template>
