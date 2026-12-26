<script setup lang="ts">
import { nextTick, ref, watch } from "vue"
import { RouterView, useRoute } from "vue-router"
import TabBar from "./parts/TabBar.vue"

const route = useRoute(), main = ref<HTMLElement>()
// whoever hears the page starts again from its top
watch(() => route.path, (_, before) => { if (before) void nextTick(() => main.value?.focus({ preventScroll: true })) })
</script>

<template>
  <main ref="main" tabindex="-1" :class="{ tabs: route.meta.tab }"><RouterView /></main>
  <TabBar v-if="route.meta.tab" :on="route.meta.tab" />
</template>
