<script setup lang="ts">
// The feed and soil to buy for all the plants together, what for, and what is there already.
import { ref } from "vue"
import { buzz } from "../effects.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Row from "../parts/Row.vue"
import { share } from "../share.ts"
import { feeds, forWhom, have, keep, letter, nameOf, soils, toBuy } from "../store/shopping.ts"
import { change } from "../store/sync.ts"
import { justChanged } from "../taps.ts"
import { t } from "../words/index.ts"

const copied = ref(false), early = justChanged(() => have.value.join())
function mark(code: (typeof have.value)[number], there: boolean): void { if (early.value) return; buzz(12); copied.value = false; void change(keep(code, there)) }
async function send(): Promise<void> { copied.value = (await share(letter())) === "copied" }
</script>

<template>
  <div class="page list">
    <div class="head">
      <Bar to="/month" />
      <h1>{{ t.shopping.title }}</h1>
      <p class="lead">{{ toBuy ? t.shopping.about : t.shopping.nothing }}</p>
    </div>
    <div class="half">
      <Group v-if="feeds.length" :title="t.feed">
        <Row v-for="i in feeds" :key="i.code" icon="feed" :title="nameOf(i.code)" :detail="forWhom(i)"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.shopping.have, nameOf(i.code))" @click="mark(i.code, true)">{{ t.shopping.have }}</Link></Row>
      </Group>
      <Group v-if="soils.length" :title="t.shopping.soils">
        <Row v-for="i in soils" :key="i.code" icon="pot" :title="nameOf(i.code)" :detail="forWhom(i)"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.shopping.have, nameOf(i.code))" @click="mark(i.code, true)">{{ t.shopping.have }}</Link></Row>
      </Group>
      <Button v-if="toBuy" class="part" @click="send">{{ copied ? t.copied : t.shopping.send }}</Button>
    </div>
    <div class="half">
      <Group v-if="have.length" :title="t.shopping.got">
        <Row v-for="c in have" :key="c" :icon="c.startsWith('feed.') ? 'feed' : 'pot'" :title="nameOf(c)"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.shopping.over, nameOf(c))" @click="mark(c, false)">{{ t.shopping.over }}</Link></Row>
      </Group>
    </div>
  </div>
</template>
