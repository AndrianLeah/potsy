import { computed, reactive, ref } from "vue"
import { t } from "./words/index.ts"

/** Of a long list the first three, and all of it when asked. Four are shown at once: a tap for one more is not worth it. */
export function few<T>(list: () => readonly T[]) {
  const whole = ref(false), long = computed(() => !whole.value && list().length > 4)
  return reactive({ rows: computed(() => (long.value ? list().slice(0, 3) : list())), more: computed(() => (long.value ? t.showMore : undefined)), open: () => { whole.value = true } })
}
