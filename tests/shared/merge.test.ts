import { expect, test } from "vitest"
import type { Change, Plant } from "../../shared/types.ts"
import { create, merge } from "../../src/store/merge.ts"

const id = "11111111-1111-4111-8111-111111111111"
const row: Plant = { id, rev: 7, name: "Basilico", type: null, place: null, near: null, pot: "medium", species: null, wild: null, photo: null, ask: null, still: null, amount: null, ended: null, removed: 0 }
const edit = (set: Record<string, unknown>, more: Partial<Change> = {}): Change => ({ table: "plant", id, set, ...more })

test("what this phone still has to send stays on top of what arrives", () => {
  expect(merge("plant", row, [edit({ name: "Menta" }), edit({ pot: "large" }), edit({ name: "Salvia" })])).toEqual({ ...row, name: "Salvia", pot: "large" })
  expect(merge("plant", row, [])).toBe(row)
})
test("nothing done here brings back a plant that is gone for good", () => {
  const gone = { ...row, name: "", removed: 1 }
  expect(merge("plant", gone, [edit({ removed: 0 }), edit({ name: "Menta" })])).toBe(gone)
  // removed while an update was on its way, it is not gone: it waits in the bin
  expect(merge("plant", { ...row, removed: 1 }, [edit({ removed: 0 })])).toEqual(row)
})
test("a change to something else, or a creation the server already has, leaves it as it arrived", () => {
  expect(merge("plant", row, [edit({ name: "Menta" }, { id: "2" }), edit({ name: "Menta" }, { table: "place" }), edit({ name: "Vecchia" }, { add: true })])).toEqual(row)
})
test("a new row has every field, also those nobody chose", () => {
  expect(create(edit({ name: "Basilico", pot: "medium" }, { add: true }), "elena")).toEqual({ ...row, rev: 0 })
  expect(create({ table: "answer", id, add: true, set: { plant: "p", kind: "moist", at: 5 } }, "elena")).toEqual({ id, rev: 0, plant: "p", kind: "moist", at: 5, note: null, member: "elena", undone: 0 })
})
