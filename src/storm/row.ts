// The row of a warning on the page, which lights up when something is said about it.
import type { Notice } from "../../shared/notices.ts"
import { move } from "../effects.ts"
import { notices } from "../store/notices.ts"
import { LIGHT } from "./scenes.ts"

/** Several of one kind stand on the page in the order of `notices`. */
export function rowOf(n: Notice): Element | undefined {
  return document.querySelectorAll(`[data-warning="${n.kind}"]`)[notices.value.filter((m) => m.kind === n.kind).findIndex((m) => m.id === n.id)]
}
export function light(...all: Notice[]): void {
  for (const n of all) { const backgroundColor = LIGHT[n.kind], at = (opacity: number, offset: number) => ({ backgroundColor, opacity, offset }); move(rowOf(n), [at(0, 0), at(0.24, 0.2), at(0.24, 0.55), at(0, 1)], { duration: 1900, pseudoElement: "::after" }) }
}
