// Which piece of a photo is seen in a square window over it: arithmetic only.
export interface Size { width: number; height: number }
/** How far the middle of the photo is from that of the window, in widths of the window, and how much larger it is than just enough to fill it. */
export interface Frame { x: number; y: number; zoom: number }
export const START: Frame = { x: 0, y: 0, zoom: 1 }, MOST = 4

const between = (least: number, v: number, most: number) => Math.min(Math.max(least, v), most)
/** As large as the window sees it, in widths of the window. */
export const spread = ({ width, height }: Size, zoom = 1): Size => { const one = Math.min(width, height); return { width: (width / one) * zoom, height: (height / one) * zoom } }
/** The window is always full: the photo goes no further than its edge. */
function full({ x, y, zoom }: Frame, photo: Size): Frame {
  const { width, height } = spread(photo, zoom), aside = (width - 1) / 2, above = (height - 1) / 2
  // no -0: it would not be equal to the start
  return { x: between(-aside, x, aside) + 0, y: between(-above, y, above) + 0, zoom }
}
export const moved = (f: Frame, dx: number, dy: number, photo: Size): Frame => full({ ...f, x: f.x + dx, y: f.y + dy }, photo)
/** `at` is what stays under the fingers, from the middle of the window. */
export function zoomed(f: Frame, zoom: number, at: { x: number; y: number }, photo: Size): Frame {
  const to = between(1, zoom, MOST), by = to / f.zoom
  return full({ x: at.x - (at.x - f.x) * by, y: at.y - (at.y - f.y) * by, zoom: to }, photo)
}
/** The piece of the photo in the window, in its own dots. */
export function square({ x, y, zoom }: Frame, { width, height }: Size): { x: number; y: number; side: number } {
  const side = Math.min(width, height) / zoom
  return { x: between(0, (width - side) / 2 - x * side, width - side), y: between(0, (height - side) / 2 - y * side, height - side), side }
}
