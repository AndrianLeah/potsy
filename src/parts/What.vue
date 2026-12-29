<script setup lang="ts">
// "What plant is it?": what the photo said, a search, or at least the type.
import { ref } from "vue"
import type { Plant } from "../../shared/types.ts"
import { about, type Match } from "../store/catalogue.ts"
import { lookAt } from "../store/recognise.ts"
import { useSend } from "../store/send.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Group from "./Group.vue"
import Link from "./Link.vue"
import Looking from "./Looking.vue"
import Option from "./Option.vue"
import Photo from "./Photo.vue"
import Search from "./Search.vue"
import Sheet from "./Sheet.vue"
import Small from "./Small.vue"
import Types from "./Types.vue"

/** `guesses` are from its photo, looked at before; `photo` is one that still can be. */
const { type, guesses, photo, looking } = defineProps<{ /** Nothing when the plant is known: then none is the chosen one. */ type?: Plant["type"]; guesses?: Match[]; photo?: string | null; /** It is being looked at already. */ looking?: boolean }>()
defineEmits<{ close: []; match: [plant: Match]; type: [type: Plant["type"]] }>()
const text = ref(""), seen = ref<Match[]>()
/** The types are many: they open at a tap, or at once where there is nothing better to choose from. */
const open = ref(!guesses?.length && !photo)
const { wrong, busy, send: look } = useSend(async () => { seen.value = (await lookAt(photo!)).guesses })
</script>

<template>
  <Sheet :title="t.whatAsk" @close="$emit('close')">
    <Search v-model="text" @match="$emit('match', $event)" @type="$emit('type', $event)" />
    <template v-if="!text.trim()">
      <Group v-if="(seen ?? guesses)?.length" :title="t.fromPhoto">
        <Option v-for="m in seen ?? guesses" :key="m.species" :title="m.name" :detail="about(m)" @click="$emit('match', m)" />
        <Small>{{ t.neverEat }}</Small>
        <Small>{{ t.namesBy }}</Small>
      </Group>
      <p v-else-if="seen" role="status">{{ t.dontKnow }}</p>
      <template v-else-if="photo && (busy || looking)"><Photo :id="photo" large><Looking /></Photo><p>{{ t.lookingFor }}</p></template>
      <Button v-else-if="photo" type="button" second @click="look">{{ t.askPhoto }}</Button>
      <p v-if="wrong" role="alert">{{ wrong }}</p>
      <Group v-if="open" :title="t.orType"><Types :type="type" @choose="$emit('type', $event)" /></Group>
      <Link v-else type="button" @click="open = true">{{ t.orType }}</Link>
    </template>
  </Sheet>
</template>
