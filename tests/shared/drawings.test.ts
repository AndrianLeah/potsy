import { expect, test } from "vitest"
import { DRAWINGS, isDrawing } from "../../shared/drawings.ts"
import { drawings } from "../../src/parts/drawings.ts"

test("every name has its drawing, in the same order, and there are twenty", () => {
  expect(DRAWINGS).toHaveLength(20)
  expect(Object.keys(drawings)).toEqual([...DRAWINGS])
  expect([isDrawing("frog"), isDrawing("rose"), isDrawing("constructor"), isDrawing(null)]).toEqual([true, false, false, false])
})

test("a drawing is made of shapes with a colour each, all of them within its square or cut by the circle", () => {
  for (const [name, { ground, shapes }] of Object.entries(drawings)) {
    expect([name, ground]).toEqual([name, expect.stringMatching(/^#[\dA-F]{6}$/)])
    expect(shapes.length, name).toBeGreaterThan(4)
    for (const [tag, is] of shapes) {
      expect([name, tag, is.fill === "none" ? is.stroke : is.fill]).toEqual([name, expect.stringMatching(/^(path|ellipse)$/), expect.stringMatching(/^#[\dA-F]{6}$/)])
      const numbers = tag === "path" ? [...String(is.d).matchAll(/-?[\d.]+/g)].map(([n]) => Number(n)) : [is.cx, is.cy].map(Number)
      expect([name, numbers.length > 1, numbers.every((n) => n >= 0 && n <= 78)]).toEqual([name, true, true])
    }
  }
})

test("no two of one colour stand side by side, with five in a line or ten", () => {
  const ground = Object.values(drawings).map((d) => d.ground)
  for (const [i, g] of ground.entries()) if ((i + 1) % 10) expect([i, g]).not.toEqual([i, ground[i + 1]])
})
