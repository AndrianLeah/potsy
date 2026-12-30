import { expect, test } from "vitest"
import { type Frame, MOST, moved, type Size, square as exact, START, zoomed } from "../../src/frame.ts"

const wide: Size = { width: 400, height: 300 }, middle = { x: 0, y: 0 }
/** To a millionth of a dot. */
const square = (f: Frame, photo: Size) => { const { x, y, side } = exact(f, photo), near = (v: number) => Math.round(v * 1e6) / 1e6; return { x: near(x), y: near(y), side: near(side) } }

test("a photo starts with the largest square in its middle", () => {
  expect(square(START, wide)).toEqual({ x: 50, y: 0, side: 300 })
  expect(square(START, { width: 300, height: 400 })).toEqual({ x: 0, y: 50, side: 300 })
  expect(square(START, { width: 40, height: 40 })).toEqual({ x: 0, y: 0, side: 40 })
})

test("dragged further than it goes, it stops at its edge: the window is always full", () => {
  expect(square(moved(START, 1, 0, wide), wide)).toEqual({ x: 0, y: 0, side: 300 })
  expect(square(moved(START, -1, 5, wide), wide)).toEqual({ x: 100, y: 0, side: 300 })
  // a tenth of the window is 30 of its dots
  expect(square(moved(START, 0.1, 0.1, wide), wide)).toEqual({ x: 20, y: 0, side: 300 })
})

test("enlarged twice the square is half as wide; it is never larger than four times, nor smaller than the window", () => {
  expect(square(zoomed(START, 2, middle, wide), wide)).toEqual({ x: 125, y: 75, side: 150 })
  expect(zoomed(START, 9, middle, wide).zoom).toBe(MOST)
  expect(zoomed(zoomed(START, 3, middle, wide), 0.2, middle, wide)).toEqual(START)
})

test("what is under the fingers stays under them while no edge is in the way", () => {
  const from = moved(zoomed(START, 2, middle, wide), 0.1, -0.05, wide), at = { x: 0.2, y: -0.1 }, under = (f: Frame) => { const s = exact(f, wide); return [s.x + (at.x + 0.5) * s.side, s.y + (at.y + 0.5) * s.side] }
  const to = zoomed(from, 3, at, wide)
  under(to).forEach((v, i) => expect(v).toBeCloseTo(under(from)[i]!, 9))
})

test("whatever the photo and however it is moved, the square is inside it", () => {
  // the same numbers every time
  let seed = 7
  const any = (from: number, to: number) => { seed = (seed * 48271) % 2147483647; return from + (seed / 2147483647) * (to - from) }
  for (let i = 0; i < 200; i++) {
    const photo = { width: Math.round(any(40, 8000)), height: Math.round(any(40, 8000)) }
    let f = START
    for (let k = 0; k < 20; k++) {
      f = any(0, 1) < 0.5 ? moved(f, any(-2, 2), any(-2, 2), photo) : zoomed(f, any(0, 6), { x: any(-0.5, 0.5), y: any(-0.5, 0.5) }, photo)
      const { x, y, side } = exact(f, photo)
      expect([photo, x >= 0, y >= 0, side > 0, x + side <= photo.width + 1e-6, y + side <= photo.height + 1e-6]).toEqual([photo, true, true, true, true, true])
    }
  }
})
