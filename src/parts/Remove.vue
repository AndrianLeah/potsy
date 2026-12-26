<script setup lang="ts">
import { justChanged } from "../taps.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Sheet from "./Sheet.vue"

defineProps<{ name: string; detail?: string; /** What happens then, when it is not a thing of the whole family that goes. */ about?: string; /** Other words for the question and for yes. */ title?: string; yes?: string; busy?: boolean; wrong?: string }>()
const emit = defineEmits<{ yes: []; no: [] }>(), early = justChanged(() => 0, true)
</script>

<template>
  <Sheet :title="title ?? t.removeAsk(name)" @close="emit('no')">
    <p>{{ about ?? t.removeAbout }}</p>
    <p v-if="detail">{{ detail }}</p>
    <p v-if="wrong" role="alert">{{ wrong }}</p>
    <Button type="button" class="yes" :busy="busy" :aria-disabled="early || undefined" @click="early || emit('yes')">{{ yes ?? t.remove }}</Button>
    <Button type="button" second @click="emit('no')">{{ t.keepIt }}</Button>
  </Sheet>
</template>

<style scoped>
.yes { background: var(--bad); color: var(--ground); }
</style>
