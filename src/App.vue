<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue"
import { RouterView, useRoute } from "vue-router"
import TabBar from "./parts/TabBar.vue"
import { wide } from "./wide.ts"

const route = useRoute(), main = ref<HTMLElement>()
// a form asks for all the attention of a phone; where it is wide there is room for the menu
const bar = computed(() => (route.meta.form && !wide.value ? undefined : route.meta.tab))

// whoever hears the page starts again from its top
watch(() => route.path, (_, before) => { if (before) void nextTick(() => main.value?.focus({ preventScroll: true })) })
</script>

<template>
  <main ref="main" tabindex="-1" :class="{ tabs: bar }"><RouterView :key="route.path" /></main>
  <TabBar v-if="bar" :on="bar" />
</template>
