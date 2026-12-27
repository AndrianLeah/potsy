// What is noted with one tap on a row, and taken back with another as long as the screen is open.
import { shallowRef } from "vue"
import type { Answer, Change } from "../../shared/types.ts"
import { buzz } from "../effects.ts"
import type { IconName } from "../parts/icons.ts"
import { justChanged } from "../taps.ts"
import { change } from "./sync.ts"

/** `text`: what the row says then; `back`: what takes it all back. */
export interface Done { key: string; icon: IconName; text: string; is: Change[]; back: Change[] }
/** An answer, and the change that takes it back. */
export function say(plant: string, kind: Answer["kind"], note?: string, at = Date.now()): [is: Change, back: Change] {
  const id = crypto.randomUUID()
  return [{ table: "answer", id, add: true, set: { plant, kind, at, ...(note && { note }) } }, { table: "answer", id, set: { undone: 1 } }]
}

export function useDone<T extends Done = Done>() {
  const done = shallowRef<T[]>([]), early = justChanged(() => done.value.length)
  /** `sure`: it is not the tap itself, but what came of it. */
  function tell(d: T, sure = false): void { if (early.value && !sure) return; buzz(12); done.value = [...done.value, d]; void change(...d.is) }
  function undo(d: T): void { if (early.value) return; buzz(6); done.value = done.value.filter((x) => x.key !== d.key); void change(...d.back) }
  return { done, early, tell, undo }
}
