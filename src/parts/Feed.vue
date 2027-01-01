<script setup lang="ts">
// What to feed today, with the water it gets anyway: one tap for all, which can be taken back until midnight.
import { buzz } from "../effects.ts"
import { feedNow, feedsText, justFed, toFeed, unfed } from "../store/feed.ts"
import { change } from "../store/sync.ts"
import { justChanged } from "../taps.ts"
import { listed } from "../when.ts"
import { lang, t } from "../words/index.ts"
import Link from "./Link.vue"
import Row from "./Row.vue"

const early = justChanged(() => [...toFeed.value.map((p) => p.id), "", ...justFed.value.map((f) => f.is.id)].join())
function all(): void { if (early.value) return; buzz(12); void change(...feedNow()) }
function undo(): void { if (early.value) return; buzz(6); void change(...unfed(...justFed.value.map((f) => f.is.id))) }
</script>

<template>
  <Row v-if="toFeed.length" data-warning="feed" icon="feed" :title="t.feeding.now" :detail="feedsText(toFeed)"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.done, t.feeding.now)" @click="all">{{ t.done }}</Link></Row>
  <Row v-else-if="justFed.length" icon="feed" :title="t.feeding.done" :detail="listed(lang, justFed.map((f) => f.plant.name), t.count.more)"><Link :aria-disabled="early || undefined" @click="undo">{{ t.undo }}</Link></Row>
</template>
