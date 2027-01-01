<script setup lang="ts">
// What can be sown or planted here in these weeks. Two taps, and it is in the garden.
import { computed, onMounted, ref, watchEffect } from "vue"
import { useRoute, useRouter } from "vue-router"
import { outside } from "../../shared/base.ts"
import { DAY } from "../../shared/day.ts"
import { buzz } from "../effects.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Fact from "../parts/Fact.vue"
import Field from "../parts/Field.vue"
import Group from "../parts/Group.vue"
import Option from "../parts/Option.vue"
import Sheet from "../parts/Sheet.vue"
import { begin, clash, type Sowing, sowings, wayOf, windowText } from "../store/garden.ts"
import { home, when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { change, sure } from "../store/sync.ts"
import { t } from "../words/index.ts"

const { id } = defineProps<{ id: string }>(), router = useRouter(), route = useRoute()
const place = computed(() => { const p = house.place.get(id); return p && !p.removed && outside(p) ? p : undefined })
watchEffect(() => { if (sure.value && !place.value) void router.replace("/home") })
const chosen = ref<Sowing>(), amount = ref("")
onMounted(() => { const { crop } = route.query; if (crop) chosen.value = [...sowings.value.now, ...sowings.value.soon].find((s) => s.species === crop) })
const had = computed(() => (chosen.value && place.value ? clash(chosen.value.crop, place.value).map((p) => p.name) : []))
/** What people do most in this window comes first; a bulb is never sown. */
const ways = computed((): ("sown" | "planted")[] => (!chosen.value ? [] : chosen.value.crop.start === "set" ? ["planted"] : chosen.value.crop.start === "bed" && chosen.value.how === "out" ? ["planted", "sown"] : ["sown", "planted"]))
const frost = computed(() => { const f = home.value?.frost_last; return typeof f !== "number" ? "" : f ? t.pair(t.lastFrost, when.date(Date.UTC(2025, 0, f) / DAY)) : t.rarelyFreezes })
async function start(kind: "sown" | "planted"): Promise<void> {
  const { id: plant, changes } = begin(chosen.value!, kind, place.value!, amount.value.trim())
  buzz(12); chosen.value = undefined; amount.value = ""
  await change(...changes)
  await router.push(`/plant/${plant}`)
}
</script>

<template>
  <div v-if="place" class="page list">
    <div class="head">
      <Bar :to="`/place/${id}`" />
      <h1>{{ t.whatToSow }}</h1>
      <p class="lead">{{ frost || t.whatToSowAbout }}</p>
    </div>
    <div class="half">
      <Group :title="t.nowOn">
        <Option v-for="s in sowings.now" :key="s.species" :title="s.name" :detail="windowText(s)" @click="chosen = s" />
        <p v-if="!sowings.now.length">{{ t.nothingToSow }}</p>
      </Group>
    </div>
    <div class="half">
      <Group v-if="sowings.soon.length" :title="t.soonOn">
        <Option v-for="s in sowings.soon" :key="s.species" :title="s.name" :detail="windowText(s)" @click="chosen = s" />
      </Group>
      <Sheet v-if="chosen" :title="chosen.name" @close="chosen = undefined">
        <div class="facts">
          <Fact :label="wayOf(chosen)" :value="chosen.now ? t.until(when.date(chosen.to)) : t.from(when.date(chosen.from))" />
          <Fact :label="t.readyAfter" :value="t.aboutDays(when.days(Math.round((chosen.crop.days[0] + chosen.crop.days[1]) / 2)))" />
        </div>
        <p v-if="had.length">{{ t.clash(had.join(", ")) }}</p>
        <Field v-model="amount" :label="t.amountHint" icon="plants" autocomplete="off" maxlength="20" />
        <Button v-for="(k, i) in ways" :key="k" :second="i > 0" @click="start(k)">{{ k === "sown" ? t.sownToday : t.plantedToday }}</Button>
      </Sheet>
    </div>
  </div>
</template>
