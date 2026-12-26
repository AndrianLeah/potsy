import { ref } from "vue"
import { errorText } from "../words/index.ts"

/** One form: sends once at a time and puts what went wrong into words. */
export function useSend(work: () => Promise<unknown>) {
  const wrong = ref(""), busy = ref(false)
  async function send(): Promise<void> {
    if (busy.value) return
    busy.value = true; wrong.value = ""
    try { await work() } catch (e) { wrong.value = errorText(e) } finally { busy.value = false }
  }
  return { wrong, busy, send }
}
