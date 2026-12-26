<script setup lang="ts">
import PlantRow from "../parts/PlantRow.vue"
import { plants } from "../store/home.ts"
import { t } from "../words/index.ts"
</script>

<template>
  <div class="page">
    <h1>{{ t.tabs.plants }}</h1>
    <div><PlantRow v-for="p in plants" :key="p.id" :plant="p" /></div>
  </div>
</template>
