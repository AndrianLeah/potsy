// How a plant is watered, what it is fed with and when: from its values, its pot and what was written of it.
import { expect, test } from "vitest"
import { clock, dayNumber, isoDay } from "../../shared/day.ts"
import { FEEDS, feedDay, feedingOf, type Last, meant } from "../../shared/feed.ts"
import { careOf } from "../../shared/care.ts"
import { type Plant, TYPES } from "../../shared/types.ts"
import { waterWay } from "../../shared/water.ts"

const plant = (p: Partial<Plant> = {}): Plant => ({ id: "a", rev: 1, name: "Pianta", type: null, species: null, wild: null, place: "p", pot: "medium", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
const how = (p: Partial<Plant>, hardness: number | null = null) => waterWay(plant(p), hardness)

test("each plant is watered its own way", () => {
  expect(how({ species: "Epipremnum aureum", type: "climber" })).toEqual({ when: "dry", how: "pot" })
  expect(how({ species: "Monstera deliciosa", type: "climber" })).toEqual({ when: "normal", how: "pot", which: "lime" })
  expect(how({ species: "Nephrolepis exaltata", type: "fern" })).toMatchObject({ when: "thirsty", how: "pot" })
  expect(how({ species: "Echeveria elegans", type: "succulent" })).toMatchObject({ when: "dry", how: "succulent" })
  // also the ones the app has no values for
  for (const species of ["Lutheria splendens", "Vriesea ospinae", "Aechmea fasciata", "Guzmania lingulata"]) expect(how({ species, type: "tropical" }).how, species).toBe("cup")
  for (const species of ["Streptocarpus ionanthus", "Cyclamen persicum"]) expect(how({ species, type: "tropical" }).how, species).toBe("below")
  expect(how({ species: "Cattleya labiata", type: "orchid" }).how).toBe("orchid")
  expect(how({ species: "Tillandsia ionantha", type: "tropical" })).toMatchObject({ when: "air", how: "air" })
  expect(how({ species: "Sarracenia purpurea", type: "tropical" }, 5)).toEqual({ when: "bog", how: "bog", which: "rain" })
  expect(how({ species: "Dionaea muscipula", type: "tropical", pot: "ground" }).how).toBe("bog")
  // sold in a pot with soil, unlike the others of its genus
  expect(how({ species: "Tillandsia guatemalensis", type: "tropical" }).how).toBe("pot")
  expect(how({ species: "Cyperus alternifolius", type: "tropical" }, 8)).toMatchObject({ when: "bog", how: "bog" })
  expect(how({ species: "Cyperus alternifolius", type: "tropical" }).which).not.toBe("rain")
  expect(how({})).toEqual({ when: "normal", how: "pot" })
})

test("carnivorous plants want rain and no feed, whatever type someone chose for them", () => {
  for (const species of ["Sarracenia purpurea", "Drosera capensis", "Pinguicula moranensis", "Nepenthes ventricosa", "Darlingtonia californica", "Cephalotus follicularis", "Heliamphora nutans"]) for (const type of [null, "tropical"] as const) {
    expect(how({ species, type }, 5).which, species).toBe("rain")
    expect(feedingOf(plant({ species, type })), species).toBe("little")
  }
  expect(how({ species: "Nepenthes ventricosa", type: "tropical" }).how).toBe("pot")
})

test("in the ground vegetables drink much, and what bears the dry drinks by itself once it has grown", () => {
  expect(how({ type: "fruitveg", pot: "ground" })).toMatchObject({ when: "ground", how: "ground", much: true })
  for (const species of ["Lavandula angustifolia", "Salvia rosmarinus", "Olea europaea", "Opuntia ficus-indica"]) {
    const { type } = careOf(plant({ species })), is = how({ species, type, pot: "ground" })
    expect(is, species).toMatchObject({ when: "rare", how: "ground" })
    expect(is.much, species).toBeUndefined()
  }
  expect([how({ type: "tree", pot: "ground" }).when, how({ species: "Tulipa gesneriana", type: "bulb", pot: "ground" }).when]).toEqual(["rare", "rare"])
  // hydrangeas and their like go on being thirsty
  expect(how({ type: "shrub", pot: "ground" }).when).toBe("ground")
  expect(how({ type: "flowers", pot: "ground" }).when).toBe("ground")
  // raised soil dries like a pot
  expect(how({ species: "Lavandula angustifolia", type: "mediterranean", pot: "bed" }).when).toBe("dry")
  // cyclamens of the garden stand in no saucer
  expect(how({ species: "Cyclamen hederifolium", type: "bulb", pot: "ground" }).how).toBe("ground")
})

test("which water: what the tap of this home leaves in a pot, and never that it is fine for a plant of which nobody wrote it", () => {
  const fern = { species: "Asplenium nidus", type: "fern" } as const
  expect(careOf(plant(fern)).lime).toBe(true)
  expect([null, 8, 15, 26].map((f) => how(fern, f).which)).toEqual(["lime", "salt", "salt", "hard"])
  // of most others nobody says a word: what is known of every pot is said
  for (const of of [{ species: "Felicia amelloides", type: "flowers" }, {}] as const) expect([null, 8, 15, 16, 32].map((f) => how(of, f).which)).toEqual([undefined, "soft", "soft", "rinse", "rinse"])
  // what minds the salts is rinsed whatever the water: the feed leaves them too
  for (const of of [{ species: "Strelitzia reginae", type: "tropical" }, { species: "Echeveria elegans", type: "succulent" }] as const) expect([null, 8, 15, 16, 32].map((f) => how(of, f).which), of.species).toEqual(["salt", "salt", "salt", "salt", "salt"])
  // that there is little lime says nothing of the fluoride
  expect([null, 8, 32].map((f) => how({ species: "Dracaena marginata", type: "palm" }, f))).toMatchObject([{ which: "salt", fluor: true }, { which: "salt", fluor: true }, { which: "salt", fluor: true }])
  expect(how({ species: "Chlorophytum comosum", type: "tropical" }, 8).which).not.toBe("soft")
  expect(how({ species: "Dracaena marginata", type: "palm", pot: "ground" }, 32)).not.toHaveProperty("fluor")
  expect(how({ species: "Echeveria elegans", type: "succulent", pot: "bed" }, 32).which).toBeUndefined()
  // in the ground nothing stays in a pot
  for (const pot of ["ground", "bed"] as const) expect([null, 8, 32].map((f) => how({ species: "Solanum lycopersicum", type: "fruitveg", pot }, f).which)).toEqual([undefined, "soft", undefined])
  // orchids and the cups of bromeliads mind it, also those of which nobody wrote
  for (const of of [{ species: "Vanda coerulea", type: "orchid" }, { species: "Aechmea fasciata", type: "tropical" }, { species: "Tillandsia ionantha", type: "tropical" }] as const) expect([null, 8, 26].map((f) => how(of, f).which), of.species).toEqual(["lime", "soft", "hard"])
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
  expect(feedingOf(plant({ type: "flowers" }))).toMatchObject({ food: "bloom", general: true })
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
  // and never before the cold
  expect(next({ type: "tree" }, { first: at("2027-08-25") }, "2027-08-26")).toBe("2028-03-01")
  expect(feedingOf(plant({ type: "tree" }))).toMatchObject({ often: 365, months: [3, 6] })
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
  // it did not help: still unwell. After two months nobody speaks of it any more
  expect(next(monstera, { first: old, trouble: at("2027-05-01"), same: at("2027-05-15") }, "2027-05-16")).toBeUndefined()
  expect(next(monstera, { first: old, trouble: at("2027-05-01") }, "2027-06-29")).toBeUndefined()
  expect(next(monstera, { first: old, trouble: at("2027-05-01") }, "2027-06-30")).toBe("2027-06-30")
  // hunger is a trouble that the feed heals
  expect(meant({ kind: "trouble", note: "yellow.old.feed" })).toBe("hungry")
  expect(meant({ kind: "trouble", note: "yellow.all.wet" })).toBe("trouble")
  expect(next(monstera, { first: old, trouble: at("2027-04-20"), same: at("2027-05-01"), hungry: at("2027-05-01") }, "2027-05-02")).toBe("2027-05-02")
  expect(next({ species: "Lavandula angustifolia" }, { first: old }, "2027-05-02")).toBeUndefined()
})
