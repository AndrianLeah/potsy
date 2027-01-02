// Which warning of Today is shown, and when.
import { expect, test } from "vitest"
import { FULL, type Kind, ORDER, pick, STILL, WAITS } from "../../shared/notices.ts"

const all = (...kinds: Kind[]) => kinds.map((kind) => ({ kind, id: kind }))
test("the gravest that nobody has seen yet, one at a time", () => {
  const list = all("version", "rain", "cold", "wind")
  expect(pick(list, new Set(), false)?.kind).toBe("cold")
  expect(pick(list, new Set(["cold"]), false)?.kind).toBe("wind")
  expect(pick(list, new Set(["cold", "wind", "rain", "version"]), false)).toBeUndefined()
  // seen yesterday is not seen today
  expect(pick([{ kind: "cold", id: "cold 2027-01-13" }], new Set(["cold 2027-01-12"]), false)?.kind).toBe("cold")
})
test("at night only what cannot wait for the day", () => {
  expect(ORDER.filter((k) => pick(all(k), new Set(), true))).toEqual(["unsaved", "cold", "hail", "wind", "chill", "leave", "back", "rain", "copy", "off", "offline", "version"])
  expect(pick(all("soak", "month", "rain"), new Set(), true)?.kind).toBe("rain")
})
test("each of the 26 has one place", () => {
  expect([ORDER.length, new Set(ORDER).size]).toEqual([26, 26])
  expect([...FULL, ...WAITS, ...STILL].every((k) => ORDER.includes(k))).toBe(true)
})
