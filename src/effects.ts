// The small animations, all from the prototype the owner approved. None delays anything: what was tapped is written first.
export const calm = () => document.documentElement.hasAttribute("data-still")
export const POP = "cubic-bezier(.34, 1.7, .5, 1)"

/** Plays once. Nothing happens for whoever wants no animations, here or on the whole device. */
export function move(e: Element | null | undefined, frames: Keyframe[], o: KeyframeAnimationOptions): Animation | undefined {
  return e && !calm() ? e.animate(frames, { easing: "cubic-bezier(.2, .8, .2, 1)", ...o }) : undefined
}
/** Android only: iPhones do not let a page do it. */
export function buzz(pattern: number): void { try { navigator.vibrate?.(pattern) } catch { /* not allowed yet */ } }

/** The drawing layer above the page: nothing in it can be touched, and nothing stays. */
let layer: HTMLElement | undefined
const LEAF = "M12 25 C2 18 3 6 12 1 C21 6 22 18 12 25 Z"
const DROP = "M12 1.5 C12 1.5 3.5 10.6 3.5 16 C3.5 20.7 7.3 24.5 12 24.5 C16.7 24.5 20.5 20.7 20.5 16 C20.5 10.6 12 1.5 12 1.5 Z"
function drop(size: number, frames: Keyframe[], o: KeyframeAnimationOptions, shape = DROP, colour = ""): Promise<void> {
  if (!layer) { layer = Object.assign(document.createElement("div"), { id: "fx" }); layer.setAttribute("aria-hidden", "true"); document.body.append(layer) }
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path")
  svg.setAttribute("viewBox", "0 0 24 26"); svg.setAttribute("class", "drop"); svg.setAttribute("width", String(size)); svg.setAttribute("height", String(size * 1.08))
  path.setAttribute("d", shape); if (colour) path.style.fill = `var(${colour})`
  svg.append(path); layer.append(svg)
  const gone = () => { svg.remove() }
  return svg.animate(frames, o).finished.then(gone, gone)
}
export interface Point { x: number; y: number }
export const middle = (e: Element): Point => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }

/** A drop flies in an arc from the finger to the photo. */
function fly(a: Point, b: Point, large: boolean): Promise<void> {
  const size = large ? 30 : 20, top = Math.min(a.y, b.y) - (large ? 90 : 46), frames: Keyframe[] = []
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, u = 1 - t, x = u * u * a.x + u * t * (a.x + b.x) + t * t * b.x, y = u * u * a.y + 2 * u * t * top + t * t * b.y
    const turn = (t < 0.5 ? 1 : -1) * (1 - Math.abs(2 * t - 1)) * -24
    frames.push({ transform: `translate(${x - size / 2}px, ${y - size / 2}px) rotate(${turn}deg) scale(${0.55 + Math.min(1, t * 3) * 0.45})` })
  }
  return drop(size, frames, { duration: large ? 430 : 340, easing: "cubic-bezier(.35, .1, .7, .9)" })
}
function splash({ x, y }: Point, k: number): void {
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (1.08 + i * 0.14) + (Math.random() - 0.5) * 0.2, far = (26 + Math.random() * 16) * k, size = (6 + Math.random() * 5) * k
    const dx = Math.cos(angle) * far, dy = Math.sin(angle) * far, at = (mx: number, my: number, s: number) => `translate(${x - size / 2 + mx}px, ${y - size / 2 + my}px) scale(${s})`
    void drop(size, [{ transform: at(0, 0, 0.4) }, { transform: at(dx, dy, 1), offset: 0.45, easing: "ease-in" }, { transform: at(dx * 1.25, dy + 34 * k, 0.2) }], { duration: 480 + Math.random() * 120, easing: "ease-out" })
  }
}
function jelly(e: Element | null, k: number): void {
  const s = (x: number, y: number) => ({ transform: `scale(${1 + x * k}, ${1 + y * k})` })
  move(e, [s(0, 0), s(0.12, -0.13), s(-0.07, 0.09), s(0.03, -0.03), s(0, 0)], { duration: 460, easing: "ease-out" })
}
function grow(mark: Element): void {
  move(mark, [{ transform: "translateY(14px) scale(0)" }, { transform: "none" }], { duration: 420, easing: POP })
  for (const [leaf, turn] of [[".l", 38], [".r", -38]] as const) move(mark.querySelector(leaf), [{ transform: `rotate(${turn}deg)` }, { transform: `rotate(${turn * -0.24}deg)` }, { transform: "none" }], { duration: 620, delay: 120 })
}

/** The little pot is glad: at every answer, and when someone touches it. */
export function cheer(pot: Element | null | undefined): void { move(pot, [{ transform: "none" }, { transform: "scale(1.12, .86) rotate(-3deg)" }, { transform: "scale(.94, 1.08) rotate(3deg)" }, { transform: "none" }], { duration: 420, easing: "ease-out" }) }
/** The last answer of the day: leaves and petals jump out of the little pot. */
export function burst(pot: Element): void {
  if (calm()) return
  const { x, y } = middle(pot), colours = ["--leaf", "--act", "--sun", "--bloom"]
  for (let i = 0; i < 16; i++) {
    const size = 11 + Math.random() * 9, far = 60 + Math.random() * 90, angle = Math.PI * (1 + Math.random()), turn = Math.random() * 360, dx = Math.cos(angle) * far, dy = Math.sin(angle) * far
    const at = (mx: number, my: number, r: number, s: number) => `translate(${x - size / 2 + mx}px, ${y - size / 2 + my}px) rotate(${r}deg) scale(${s})`
    void drop(size, [{ transform: at(0, 0, turn, 0.3) }, { transform: at(dx, dy, turn + 120, 1), offset: 0.5, easing: "ease-in" }, { transform: at(dx * 1.2, dy + 60, turn + 220, 0.4), opacity: 0 }], { duration: 560 + Math.random() * 140, easing: "ease-out" }, LEAF, colours[i % 4]!)
  }
}

/** Watered: a drop from where the finger was, a splash, and a sprout on the photo. `wait`: its turn among others. */
export async function water(finger: Point, photo: Element, wait = 0): Promise<void> {
  const mark = photo.querySelector<SVGElement>(".mark"), large = photo.clientWidth > 100
  if (!mark || calm()) return
  mark.style.visibility = "hidden"
  if (wait) await new Promise((done) => { setTimeout(done, wait) })
  if (!mark.isConnected) return
  await fly(finger, middle(photo), large)
  mark.style.visibility = ""
  if (!mark.isConnected) return
  splash(middle(photo), large ? 2.4 : 1)
  jelly(photo.querySelector("img, .icon"), large ? 0.35 : 1)
  grow(mark)
}
/** Still moist: a drop that shakes its head and goes to sleep. */
export function nap(photo: Element): void {
  const at = (transform: string, offset: number) => ({ transform, offset })
  move(photo.querySelector(".mark"), [at("translateY(10px) scale(0)", 0), at("scale(1.25)", 0.22), at("rotate(-20deg) scale(1.2)", 0.36), at("rotate(20deg) scale(1.2)", 0.5), at("rotate(-14deg) scale(1.15)", 0.64), at("rotate(9deg) scale(1.05)", 0.8), at("none", 1)], { duration: 900, easing: "ease-out" })
}
