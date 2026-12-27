import { expect, test } from "vitest"
import { isVersion, newer } from "../../shared/version.ts"

test("a version is three numbers, and nothing else is one", () => {
  for (const v of ["0.1.0", "1.0.0", "12.34.56"]) expect(isVersion(v), v).toBe(true)
  for (const v of ["", "1.0", "v1.0.0", "1.0.0-beta", "1.0.0 ", "1.0.0\n", "1..0", "<b>1.0.0</b>", "99999.0.0", 1, null, undefined, {}]) expect(isVersion(v), String(v)).toBe(false)
})

test("the numbers are compared as numbers, the first that differs decides", () => {
  for (const [a, b] of [["1.0.1", "1.0.0"], ["1.10.0", "1.9.0"], ["2.0.0", "1.99.99"], ["1.0.0", "0.1.0"]] as const) {
    expect(newer(a, b), `${a} ${b}`).toBe(true)
    expect(newer(b, a), `${b} ${a}`).toBe(false)
  }
  expect(newer("1.2.3", "1.2.3")).toBe(false)
})
