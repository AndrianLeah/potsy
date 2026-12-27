<script setup lang="ts">
import { computed, ref, watchEffect } from "vue"
import { useRouter } from "vue-router"
import { BIN } from "../../shared/types.ts"
import Bar from "../parts/Bar.vue"
import Link from "../parts/Link.vue"
import Photo from "../parts/Photo.vue"
import Remove from "../parts/Remove.vue"
import Row from "../parts/Row.vue"
import { binned, now, when } from "../store/home.ts"
import { useSend } from "../store/send.ts"
import { api, session } from "../store/session.ts"
import { change, exchange } from "../store/sync.ts"
import { first, listed } from "../when.ts"
import { lang, t } from "../words/index.ts"

const router = useRouter(), asked = ref<string[]>()
// nothing left in it, whoever took it out; and a young person removes nothing
watchEffect(() => { if (!binned.value.length || session.me?.role !== "adult") void router.replace("/plants") })
const names = computed(() => listed(lang, binned.value.filter((p) => asked.value?.includes(p.id)).map((p) => p.name), t.count.more))
/** Only those the question was about: another one may arrive meanwhile. */
const { wrong, busy, send: empty } = useSend(async () => { await exchange(); await api("DELETE", "bin", { plants: asked.value }); asked.value = undefined; await exchange() })
</script>

<template>
  <div class="page full">
    <div class="half">
      <Bar to="/plants" />
      <h1>{{ t.bin }}</h1>
      <p class="lead">{{ t.binAbout }}</p>
    </div>
    <div class="half">
      <div class="cards">
        <Row v-for="p in binned" :key="p.id" :title="p.name" :detail="first(t.goneIn(when.ahead(p.removed + BIN, now)))">
          <template #picture><Photo :id="p.photo" /></template>
          <Link @click="change({ table: 'plant', id: p.id, set: { removed: 0 } })">{{ t.putBack }}</Link>
        </Row>
      </div>
      <Link class="bad" @click="asked = binned.map((p) => p.id)">{{ t.emptyBin }}</Link>
      <Remove v-if="asked" :name="names" :title="t.emptyAsk" :detail="names" :about="t.emptyAbout" :yes="t.emptyYes" :busy="busy" :wrong="wrong" @yes="empty" @no="asked = undefined" />
    </div>
  </div>
</template>
