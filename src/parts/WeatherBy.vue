<script setup lang="ts">
// Their licence asks for a link beside whatever comes from their data.
import { t } from "../words/index.ts"
</script>

<template>
  <a href="https://open-meteo.com/" target="_blank" rel="noopener">{{ t.weatherBy }}</a>
</template>

<style scoped>
a { align-self: flex-start; display: flex; align-items: center; min-height: 44px; font: var(--small); color: var(--ink2); text-decoration: underline; text-underline-offset: 3px; }
</style>
