<script setup lang="ts">
import { session } from "../store/session.ts"
import { t } from "../words/index.ts"
</script>

<template>
  <div class="page">
    <h1>{{ t.hello(session.me?.name ?? "") }}</h1>
  </div>
</template>
