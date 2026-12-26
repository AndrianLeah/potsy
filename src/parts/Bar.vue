<script setup lang="ts">
import { computed } from "vue"
import { useRouter } from "vue-router"
import { goBack } from "../back.ts"
import { t } from "../words/index.ts"
import { shown } from "../wide.ts"
import Link from "./Link.vue"
import Tool from "./Tool.vue"

const { to } = defineProps<{ /** The screen above this one. */ to: string; action?: string }>()
defineEmits<{ action: [] }>()
const router = useRouter()
/** The screen above this one is a list that is already there, at its left. */
const there = computed(() => shown.value !== "" && ["/", "/home", "/add"].includes(to))
</script>

<template>
  <div v-if="!there || action" class="bar">
    <Tool v-if="!there" name="back" :label="t.back" @click="goBack(router, to)" />
    <Link v-if="action" class="do" type="button" @click="$emit('action')">{{ action }}</Link>
  </div>
</template>

<style scoped>
.bar { display: flex; justify-content: space-between; margin: calc(-1 * var(--space-12)) 0 calc(-1 * var(--space-4)); }
.do { margin-left: auto; text-align: right; }
</style>
