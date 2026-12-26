// The small animations, all from the prototype the owner approved. None delays anything: what was tapped is written first.
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches
export const POP = "cubic-bezier(.34, 1.7, .5, 1)"

/** Plays once. Nothing happens for whoever asked their phone for less motion. */
export function move(e: Element | null | undefined, frames: Keyframe[], o: KeyframeAnimationOptions): Animation | undefined {
  return e && !calm() ? e.animate(frames, { easing: "cubic-bezier(.2, .8, .2, 1)", ...o }) : undefined
}
/** Android only: iPhones do not let a page do it. */
export function buzz(pattern: number): void { try { navigator.vibrate?.(pattern) } catch { /* not allowed yet */ } }
