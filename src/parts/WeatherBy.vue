<script setup lang="ts">
// Their licence asks for a link beside whatever comes from their data.
import { t } from "../words/index.ts"
</script>

<template>
  <a class="credit" href="https://open-meteo.com/" target="_blank" rel="noopener">{{ t.weatherBy }}</a>
</template>
