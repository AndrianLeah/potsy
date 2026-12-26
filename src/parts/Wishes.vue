<script setup lang="ts">
// Which messages this person wants, and at what hour. It goes with them to each of their phones.
import { computed } from "vue"
import type { Member } from "../../shared/types.ts"
import { house } from "../store/house.ts"
import { session } from "../store/session.ts"
import { change } from "../store/sync.ts"
import { lang, t } from "../words/index.ts"
import Switch from "./Switch.vue"

const me = computed(() => house.member.get(session.me?.id ?? ""))
const save = (set: Partial<Member>) => { void change({ table: "member", id: me.value!.id, set }) }
const clock = new Intl.DateTimeFormat(lang, { timeStyle: "short", timeZone: "UTC" }), name = (time: string) => clock.format(new Date(`1970-01-01T${time}Z`))
/** Every half hour from five in the morning. */
const HOURS = Array.from({ length: 38 }, (_, i) => `${String(5 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`)
const hours = computed(() => [...new Set([...HOURS, me.value!.remind_at])].sort())
</script>

<template>
  <div v-if="me" class="facts">
    <Switch :label="t.onceADay" :on="me.remind === 1" @click="save({ remind: me.remind ? 0 : 1 })" />
    <label v-if="me.remind">{{ t.time }}<select :value="me.remind_at" @change="save({ remind_at: ($event.target as HTMLSelectElement).value })"><option v-for="h in hours" :key="h" :value="h">{{ name(h) }}</option></select></label>
    <Switch :label="t.frostHeat" :on="me.cold === 1" @click="save({ cold: me.cold ? 0 : 1 })" />
  </div>
</template>

<style scoped>
label { display: flex; align-items: center; justify-content: space-between; gap: var(--space-12); min-height: 52px; font: var(--body); color: var(--ink2); }
select { min-height: 44px; padding: 0 var(--space-12); border: 0; border-radius: var(--corner); background: var(--act2); color: var(--onAct2); font: var(--strong); }
</style>
