// Whose word each value on a plant's page rests on: of the plant itself, of its genus, of its family, or ours.
import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { brief } from "../../catalogue/brief.ts"
import { basisOf, inLines } from "../../shared/basis.ts"
import { COMMON } from "../../shared/common.ts"
import type { Plant } from "../../shared/types.ts"

const lines = inLines(brief(readFileSync("catalogue/sources.tsv", "utf8")))
const of = (species: string | null, type: Plant["type"], wild: string | null = null) => Object.fromEntries(basisOf({ species, type, wild }, lines).map((b) => [b.what, b]))

test("the plant's own pages, each once, and where they do not agree", () => {
  const pothos = of("Epipremnum aureum", "climber")
  expect(pothos.light!.from.some((u) => u.includes("ncsu.edu"))).toBe(true)
  expect(pothos.kind!.from.some((u) => u.includes("clemson.edu"))).toBe(true)
  expect(new Set(pothos.feed!.from).size).toBe(pothos.feed!.from.length)
  for (const [name, c] of Object.entries(COMMON)) for (const b of basisOf({ species: name, type: c.type, wild: null }, lines)) {
    expect(b.from.length > 0 || b.ours, `${name} ${b.what}`).toBe(true)
    expect(b.apart ?? false, `${name} ${b.what}`).toBe((c as { apart?: readonly string[] }).apart?.some((v) => b.of.includes(v)) ?? false)
  }
})

test("another plant of the genus speaks through the one that knows, one of a family through what holds for all of it", () => {
  expect(of("Epipremnum pinnatum", "climber").light!.from).toEqual(of("Epipremnum aureum", "climber").light!.from)
  // nobody we know wrote of this genus, but it is an aroid
  const aroid = of("Colocasia esculenta", "tropical")
  expect(aroid.pets!.from.length).toBeGreaterThan(0)
  expect(aroid.which!.from.length + Number(aroid.which!.ours ?? false)).toBeGreaterThan(0)
})

test("what we made ourselves says so, and what nobody wrote is not there", () => {
  const herb = of(null, "herb")
  expect(herb.kind).toMatchObject({ from: [], ours: true })
  expect(herb.pets).toBeUndefined()
  // the months are of a page, what it is fed with is our usual for its type
  expect(of("Persea americana", "tree").feed).toMatchObject({ from: [expect.stringContaining("persea-americana")], ours: true })
  expect(of("Aloe vera", "succulent").feed!.ours).toBeUndefined()
  // little feed is little of anything
  expect(of("Calluna vulgaris", "shrub").feed!.ours).toBeUndefined()
  // of the pages on this shrub none says what it is fed with: its family does
  expect(of("Pieris japonica", "shrub").which!.ours ?? of("Pieris japonica", "shrub").which!.from.length).toBeTruthy()
  // measured where it grows wild
  expect(of("Achillea millefolium", "flowers", "c275").light!.from).toEqual(["https://doi.org/10.3897/VCS.98324"])
})
