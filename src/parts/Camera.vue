<script setup lang="ts">
import { ref } from "vue"

/** Opens the camera, or the one that looks at whoever holds the phone, the photos already taken, or lets the phone ask which. */
const { from } = defineProps<{ from: "camera" | "self" | "album" | "either" }>()
const emit = defineEmits<{ photos: [files: File[]] }>(), input = ref<HTMLInputElement>()
defineExpose({ open: () => input.value!.click() })
function chosen(): void {
  const files = [...input.value!.files!]
  // the same photo can be chosen again
  input.value!.value = ""
  if (files.length) emit("photos", files)
}
</script>

<template>
  <input ref="input" type="file" accept="image/*" :multiple="from === 'album'" :capture="from === 'camera' ? 'environment' : from === 'self' ? 'user' : undefined" hidden @change="chosen" />
</template>
