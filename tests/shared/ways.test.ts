// How a plant is watered, what it is fed with and when: from its values, its pot and what was written of it.
import { expect, test } from "vitest"
import { clock, dayNumber, isoDay } from "../../shared/day.ts"
import { FEEDS, feedDay, feedingOf, type Last } from "../../shared/feed.ts"
import { careOf } from "../../shared/care.ts"
import { type Plant, TYPES } from "../../shared/types.ts"
import { waterWay } from "../../shared/water.ts"

const plant = (p: Partial<Plant> = {}): Plant => ({ id: "a", rev: 1, name: "Pianta", type: null, species: null, wild: null, place: "p", pot: "medium", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
const how = (p: Partial<Plant>, hardness: number | null = null) => waterWay(plant(p), hardness)

test("each plant is watered its own way", () => {
  expect(how({ species: "Monstera deliciosa", type: "climber" })).toEqual({ when: "normal", how: "pot", which: "fine" })
  expect(how({ species: "Nephrolepis exaltata", type: "fern" })).toMatchObject({ when: "thirsty", how: "pot" })
  expect(how({ species: "Echeveria elegans", type: "succulent" })).toMatchObject({ when: "dry", how: "succulent" })
  // also the ones the app has no values for
  for (const species of ["Vriesea splendens", "Aechmea fasciata", "Guzmania lingulata"]) expect(how({ species, type: "tropical" }).how, species).toBe("cup")
  for (const species of ["Streptocarpus ionanthus", "Cyclamen persicum"]) expect(how({ species, type: "tropical" }).how, species).toBe("below")
  expect(how({ species: "Cattleya labiata", type: "orchid" }).how).toBe("orchid")
  expect(how({ species: "Tillandsia ionantha", type: "tropical" })).toMatchObject({ when: "air", how: "air" })
  expect(how({ species: "Sarracenia purpurea", type: "tropical" }, 5)).toEqual({ when: "bog", how: "bog", which: "rain" })
  expect(how({ type: "fruitveg", pot: "ground" })).toMatchObject({ when: "ground", how: "ground" })
  expect(how({ species: "Dionaea muscipula", type: "tropical", pot: "ground" }).how).toBe("bog")
  expect(how({})).toEqual({ when: "normal", how: "pot", which: "fine" })
})

test("which water: only a plant that minds lime cares, and then the tap of this home decides", () => {
  const fern = { species: "Asplenium nidus", type: "fern" } as const
  expect(careOf(plant(fern)).soft).toBe(true)
  expect([null, 8, 15, 26].map((f) => how(fern, f).which)).toEqual(["lime", "soft", "soft", "hard"])
  expect([null, 8, 26].map((f) => how({ species: "Monstera deliciosa" }, f).which)).toEqual(["fine", "fine", "fine"])
})

test("each plant has its feed, and how often", () => {
  expect(feedingOf(plant({ species: "Solanum lycopersicum", type: "fruitveg", pot: "large" }))).toEqual({ food: "bloom", often: 14, months: [6, 9] })
  expect(feedingOf(plant({ species: "Spathiphyllum wallisii" }))).toEqual({ food: "green", often: 60, months: [3, 8] })
  expect(feedingOf(plant({ species: "Vaccinium corymbosum" }))).toMatchObject({ food: "acid", often: 14 })
  expect(feedingOf(plant({ species: "Phalaenopsis" }))).toMatchObject({ food: "orchid" })
  // from the plant of its genus, then from its type
  expect(feedingOf(plant({ species: "Citrus sinensis", type: "tree" }))).toMatchObject({ food: "citrus" })
  expect(feedingOf(plant({ type: "succulent" }))).toEqual({ food: "cactus", often: 30, months: [3, 9] })
  for (const type of TYPES) if (careOf(plant({ type })).feed) expect(feedingOf(plant({ type })), type).toBeTruthy()
})

test("of a plant nobody wrote about holds the rule for pots, where there is one, and it says so", () => {
  expect(careOf(plant({ species: "Aglaonema commutatum", type: "tropical" })).feed).toBeNull()
  expect(feedingOf(plant({ species: "Aglaonema commutatum", type: "tropical" }))).toEqual({ food: "green", often: 30, months: [6, 8], general: true })
  expect(feedingOf(plant({ type: "flowers" }))).toMatchObject({ general: true })
  expect(feedingOf(plant({ species: "Sempervivum tectorum", type: "succulent" }))).toBeUndefined()
  expect(feedingOf(plant({ species: "Tillandsia ionantha", type: "tropical" }))).toBeUndefined()
  expect(feedingOf(plant())).toBeUndefined()
})

test("what needs little gets no date, nor what grows in the ground", () => {
  expect(feedingOf(plant({ species: "Lavandula angustifolia" }))).toBe("little")
  expect(feedingOf(plant({ species: "Dionaea muscipula" }))).toBe("little")
  for (const pot of ["ground", "bed"] as const) expect(feedingOf(plant({ species: "Solanum lycopersicum", pot })), pot).toBe("ground")
  expect(FEEDS).toContain("fed")
})

const rome = clock("Europe/Rome"), at = (iso: string) => rome.start(dayNumber(iso)) + 9 * 3_600_000
const next = (p: Partial<Plant>, last: Last, today: string, lat: number | null = 45) => { const d = feedDay(plant(p), last, lat, rome.day, dayNumber(today)); return d === undefined ? undefined : isoDay(d) }
const old = at("2026-01-10"), monstera = { species: "Philodendron hederaceum" } as const // monthly, April to September

test("it is time in its months, that long after the last one", () => {
  expect(next(monstera, { first: old }, "2027-05-02")).toBe("2027-05-02")
  expect(next(monstera, { first: old, fed: at("2027-05-02") }, "2027-05-20")).toBe("2027-06-01")
  expect(next(monstera, { first: old, fed: at("2027-05-02") }, "2027-06-10")).toBe("2027-06-10")
  // out of its months it waits for them
  expect(next(monstera, { first: old }, "2026-12-26")).toBe("2027-04-01")
  expect(next(monstera, { first: old, fed: at("2027-09-20") }, "2027-09-25")).toBe("2028-04-01")
  // south of the equator they are the other ones
  expect(next(monstera, { first: old }, "2026-12-26", -34)).toBe("2026-12-26")
  // over the end of the year
  expect(next({ species: "Cyclamen persicum" }, { first: old }, "2026-12-26")).toBe("2026-12-26")
  expect(next({ species: "Cyclamen persicum" }, { first: old }, "2027-06-26")).toBe("2027-09-01")
})

test("once a year is once in each spring, whatever day it was the last time", () => {
  const rosemary = { species: "Salvia rosmarinus" } as const // May and June
  expect(next(rosemary, { first: old, fed: at("2027-06-28") }, "2027-06-29")).toBe("2028-05-01")
  expect(next(rosemary, { first: old, fed: at("2027-05-02") }, "2027-06-29")).toBe("2028-05-01")
})

test("new soil feeds by itself for six weeks, and of a plant that has just come nobody knows", () => {
  expect(next(monstera, { first: old, repotted: at("2027-05-02") }, "2027-05-20")).toBe("2027-06-13")
  expect(next(monstera, { first: old, fed: at("2027-04-20"), repotted: at("2027-05-02") }, "2027-05-20")).toBe("2027-06-13")
  expect(next({ species: "Solanum lycopersicum", pot: "large" }, { first: at("2027-05-10"), planted: at("2027-05-10") }, "2027-06-05")).toBe("2027-06-21")
  expect(next(monstera, { first: at("2027-05-10") }, "2027-05-20")).toBe("2027-06-21")
  expect(next(monstera, {}, "2027-05-20")).toBe("2027-07-01")
  // once someone has fed it, the day it came says nothing more
  expect(next(monstera, { first: at("2027-05-10"), fed: at("2027-05-12") }, "2027-05-20")).toBe("2027-06-11")
})

test("not while it is unwell", () => {
  expect(next(monstera, { first: old, trouble: at("2027-05-01") }, "2027-05-02")).toBeUndefined()
  expect(next(monstera, { first: old, trouble: at("2027-05-01"), better: at("2027-05-15") }, "2027-05-20")).toBe("2027-05-20")
  expect(next({ species: "Lavandula angustifolia" }, { first: old }, "2027-05-02")).toBeUndefined()
})
