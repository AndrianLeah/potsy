// What fingers, a mouse and a wheel do to something that can be moved and enlarged. Lengths are in pixels.
export interface Does {
  move(x: number, y: number): void
  /** So many times as large, around a point counted from the middle. */
  zoom(by: number, x: number, y: number): void
}

/** One finger or the mouse moves it, two fingers or the wheel enlarge it. It listens as long as `e` is there; the style of `e` keeps the page from scrolling under the finger. */
export function follow(e: HTMLElement, does: Does): void {
  const down = new Map<number, { x: number; y: number }>()
  const point = (p: MouseEvent) => { const r = e.getBoundingClientRect(); return { x: p.clientX - r.x - r.width / 2, y: p.clientY - r.y - r.height / 2 } }
  /** The middle of the fingers, and how far apart they are; a third one does nothing. */
  const fingers = () => { const [a, b = a] = [...down.values()]; return { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2, apart: Math.hypot(a!.x - b!.x, a!.y - b!.y) } }
  e.addEventListener("pointerdown", (p) => { if (p.button) return; e.setPointerCapture(p.pointerId); down.set(p.pointerId, point(p)) })
  e.addEventListener("pointermove", (p) => {
    if (!down.has(p.pointerId)) return
    const before = fingers()
    down.set(p.pointerId, point(p))
    const after = fingers()
    does.move(after.x - before.x, after.y - before.y)
    if (before.apart && after.apart) does.zoom(after.apart / before.apart, after.x, after.y)
  })
  for (const over of ["pointerup", "pointercancel", "lostpointercapture"] as const) e.addEventListener(over, (p) => { down.delete(p.pointerId) })
  // two fingers on a trackpad are a wheel with ctrl, in smaller steps; some browsers count lines instead of pixels
  e.addEventListener("wheel", (w) => { w.preventDefault(); const { x, y } = point(w); does.zoom(Math.exp(-w.deltaY * (w.ctrlKey ? 0.01 : 0.002) * (w.deltaMode ? 16 : 1)), x, y) }, { passive: false })
}
