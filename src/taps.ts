// A finger that taps twice must not touch what has only just come under it.
import { type Ref, ref, watch } from "vue"

/** True for half a second after `what` has changed, by this tap or by someone else's phone: other buttons stand there now, and nobody has read them yet. */
export function justChanged(what: () => unknown, now = false): Readonly<Ref<boolean>> {
  const early = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  const begin = () => { early.value = true; clearTimeout(timer); timer = setTimeout(() => { early.value = false }, 500) }
  watch(what, begin)
  if (now) begin()
  return early
}

let last = { at: -Infinity, x: 0, y: 0 }
/** Whether this is the second tap of a double tap, for screens where rows come, go and shrink. Keys have no place on the screen, and always count. */
export function again(e: MouseEvent): boolean {
  if (!e.detail) return false
  const before = last
  last = { at: e.timeStamp, x: e.clientX, y: e.clientY }
  return last.at - before.at < 400 && Math.hypot(last.x - before.x, last.y - before.y) < 20
}
