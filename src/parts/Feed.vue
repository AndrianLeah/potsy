<script setup lang="ts">
// What to feed today, with the water it gets anyway: one tap for all, which can be taken back as long as this screen is open.
import { ref } from "vue"
import type { Plant } from "../../shared/types.ts"
import { buzz } from "../effects.ts"
import { fed, feedsText, toFeed } from "../store/feed.ts"
import { change } from "../store/sync.ts"
import { justChanged } from "../taps.ts"
import { listed } from "../when.ts"
import { lang, t } from "../words/index.ts"
import Link from "./Link.vue"
import Row from "./Row.vue"

const done = ref<{ id: string; plant: Plant }[]>([]), early = justChanged(() => done.value)
function all(): void {
  if (early.value) return
  buzz(12)
  done.value = toFeed.value.map((plant) => ({ id: crypto.randomUUID(), plant }))
  void change(...done.value.map((d) => fed(d.plant.id, d.id)))
}
function undo(): void {
  if (early.value) return
  buzz(6)
  void change(...done.value.map(({ id }) => ({ table: "answer" as const, id, set: { undone: 1 } })))
  done.value = []
}
</script>

<template>
  <Row v-if="toFeed.length" icon="feed" :title="t.feeding.now" :detail="feedsText(toFeed)"><Link :aria-disabled="early || undefined" @click="all">{{ t.done }}</Link></Row>
  <Row v-else-if="done.length" icon="feed" :title="t.feeding.done" :detail="listed(lang, done.map((d) => d.plant.name), t.count.more)"><Link :aria-disabled="early || undefined" @click="undo">{{ t.undo }}</Link></Row>
</template>
