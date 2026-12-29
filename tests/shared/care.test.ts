// What the app knows of a plant before anyone has cared for it: from the plant itself, or from the closest there is.
import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { expect, test } from "vitest"
import { baseOf } from "../../shared/base.ts"
import { BASE, careOf, monthsAt } from "../../shared/care.ts"
import { COMMON, type Common, FAMILIES } from "../../shared/common.ts"
import { dayNumber, isoDay } from "../../shared/day.ts"
import { kinOf } from "../../shared/kin.ts"
import { cold, sky } from "../../shared/sky.ts"
import { isSpecies, isWild, parse, starting } from "../../shared/species.ts"
import { type Place, type Plant, TYPES } from "../../shared/types.ts"

const plant = (p: Partial<Plant> = {}): Plant => ({ id: "a", rev: 1, name: "Pianta", type: null, species: null, wild: null, place: "p", pot: "medium", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
const balcony: Place = { id: "p", rev: 1, name: "Balcone", kind: "balcony", faces: null, sun: null, rain: 0, soil: null, position: 1, removed: 0 }

test("a common plant has its own values, whatever type was chosen", () => {
  expect(careOf(plant({ species: "Ocimum basilicum", type: "herb", wild: "d476" }))).toMatchObject({ level: "species", kind: "thirsty", light: "sun", shelter: 10, pets: "safe" })
  expect(careOf(plant({ species: "Ocimum basilicum", type: "succulent" })).days).toBe(careOf(plant({ species: "Ocimum basilicum" })).days)
  // the usual of its type, for a plant that drinks like its type
  expect(careOf(plant({ species: "Ocimum basilicum" }))).toMatchObject({ days: BASE.herb.days, from: "out" })
})

test("a plant of a genus we know starts from it, and says so", () => {
  const hoya = careOf(plant({ species: "Hoya kerrii", type: "climber", wild: "w" })), own = careOf(plant({ species: "Hoya carnosa" }))
  expect(hoya).toMatchObject({ level: "genus", genus: "Hoya", kind: own.kind, days: own.days, light: own.light })
  // a whole genus written as such: every rose is a rose
  expect(careOf(plant({ species: "Rosa canina", type: "shrub", wild: "t465" }))).toMatchObject({ level: "genus", genus: "Rosa" })
  expect(careOf(plant({ species: "Phalaenopsis", type: "orchid" }))).toMatchObject({ level: "species" })
})

test("where nobody wrote of a plant nor of its genus, what holds for its family comes before its type", () => {
  const of = (species: string, type: Plant["type"], wild = "w") => careOf(plant({ species, type, wild }))
  expect(of("Homalomena rubescens", "tropical")).toMatchObject({ level: "family", family: "Araceae", light: "bright", shelter: 15, pets: "toxic", salt: true })
  expect(of("Ctenanthe oppenheimiana", "tropical")).toMatchObject({ level: "family", family: "Marantaceae", kind: "thirsty", fluor: true })
  expect(of("Vriesea splendens", "tropical")).toMatchObject({ level: "family", family: "Bromeliaceae", lime: true })
  expect(of("Gaultheria procumbens", "shrub", "t")).toMatchObject({ level: "family", family: "Ericaceae", lime: true, food: "acid" })
  expect(of("Gaultheria procumbens", "shrub", "t").shelter).toBeLessThan(0)
  // only the whole family is known, as when a photo cannot tell more
  expect(careOf(plant({ species: "Araceae", type: "tropical" }))).toMatchObject({ level: "family", family: "Araceae", pets: "toxic" })
  // the genus comes first
  expect(of("Philodendron gloriosum", "climber")).toMatchObject({ level: "genus", genus: "Philodendron" })
  // the strawberry tree is a cousin of the heathers that lives on limestone
  expect(of("Arbutus unedo", "tree", "s")).toMatchObject({ level: "type", lime: false })
  // a plant with values of its own takes from its family the ones that nobody wrote of it
  expect(of("Pieris japonica", "shrub", "t")).toMatchObject({ level: "species", food: "acid", lime: true })
  // plants of another type live otherwise, but what is toxic in the whole family is so in them too
  expect(of("Arisaema triphyllum", "flowers", "t")).toMatchObject({ level: "type", pets: "toxic" })
})

test("the families the app carries are those of Kew's list, with all their genera", () => {
  const kew = new Map<string, string>()
  for (const line of gunzipSync(readFileSync("catalogue/species.txt.gz")).toString().split("\n")) { const c = line.split("\t"); if (c[4]) kew.set(c[0]!, c[4]) }
  const alone = ["Arbutus"]
  for (const [genus, family] of kew) expect(kinOf(genus), genus).toBe(family in FAMILIES && !alone.includes(genus) ? family : undefined)
})

test("what is said of water comes from the plant, else its genus, its family, its type; that it bears something counts too", () => {
  const of = (species: string | null, type: Plant["type"] = null) => careOf(plant({ species, type }))
  // cacti and succulents mind the salts, the prickly pear and the ice plant do not
  expect([of("Echeveria elegans").salt, of(null, "succulent").salt, of("Opuntia ficus-indica").salt, of("Delosperma cooperi").salt]).toEqual([true, true, false, false])
  expect(of("Vanda coerulea", "orchid").lime).toBe(true)
  // the whole family minds them, the pothos bears more than the others
  expect([of("Zamioculcas zamiifolia").salt, of("Epipremnum aureum").salt]).toEqual([true, false])
  // prayer plants mind the fluoride of tap water and not its lime
  expect(of("Goeppertia makoyana")).toMatchObject({ lime: false, fluor: true })
  expect(of("Pilea peperomioides").lime).toBe(false)
})

test("a genus passes on what is toxic, never what is safe", () => {
  expect(COMMON["Hoya carnosa"].pets).toBe("safe")
  expect(careOf(plant({ species: "Hoya kerrii", type: "climber", wild: "w" })).pets).toBeNull()
  expect(careOf(plant({ species: "Philodendron gloriosum", type: "climber", wild: "w" })).pets).toBe("toxic")
  // also when the genus says nothing of the rest: garlic and onions
  const wild = careOf(plant({ species: "Allium ursinum", type: "bulb", wild: "t554" }))
  expect(wild).toMatchObject({ level: "type", pets: "toxic" })
  // and to a common plant of which nobody wrote: the kumquat is a citrus
  expect(COMMON["Citrus japonica"].pets).toBeNull()
  expect(careOf(plant({ species: "Citrus japonica" })).pets).toBe("toxic")
})

test("a genus speaks only for plants of its own type", () => {
  // the snake plants are dracaenas for Kew, and drink like succulents
  const cylinder = careOf(plant({ species: "Dracaena angolensis", type: "succulent", wild: "d" }))
  expect(cylinder).toMatchObject({ level: "type", kind: "dry", pets: "toxic" })
})

test("where it grows corrects the cold it bears", () => {
  const of = (wild: string | null, type: Plant["type"] = "shrub", species = "Nulla nulla") => careOf(plant({ species, type, wild })).shelter
  expect(of(null)).toBe(BASE.shrub.shelter)
  expect(of("t")).toBeLessThan(0)
  expect(of("c")).toBeLessThan(of("t"))
  expect(of("w")).toBeGreaterThanOrEqual(10)
  // a tender type from a warm place stays tender
  expect(of("w", "orchid")).toBe(BASE.orchid.shelter)
  // what grows in mild places is not left to freeze because the best known of its genus bears it
  for (const [species, type, wild] of [["Lavandula dentata", "mediterranean", "s"], ["Lavandula stoechas", "mediterranean", "s287"], ["Lilium longiflorum", "bulb", "s"], ["Narcissus papyraceus", "bulb", "s486"]] as const) expect(of(wild, type, species), species).toBe(0)
  expect(of("t", "mediterranean", "Lavandula latifolia")).toBeLessThanOrEqual(-10)
  // the hardy cyclamen and the one of the florist
  expect(of("t355", "bulb", "Cyclamen hederifolium")).toBeLessThan(careOf(plant({ species: "Cyclamen persicum" })).shelter)
})

test("an annual of warm summers does not bear the frost of the place it comes from, one of our fields does", () => {
  const list = parse(gunzipSync(readFileSync("catalogue/species.txt.gz")).toString()), of = (name: string) => starting(list.filter((g) => g.name === name.split(" ")[0]), name, 1)[0]
  const shelter = (name: string) => { const f = of(name); if (typeof f !== "object") throw new Error(name); return careOf(plant(f)).shelter }
  for (const name of ["Cosmos bipinnatus", "Physalis philadelphica", "Amaranthus caudatus", "Cleome houtteana"]) expect(shelter(name), name).toBeGreaterThanOrEqual(5)
  for (const name of ["Papaver rhoeas", "Centaurea cyanus", "Geranium pratense"]) expect(shelter(name), name).toBeLessThan(0)
})

test("a plant of wet meadows drinks more than one of dry rocks", () => {
  const wet = careOf(plant({ species: "Caltha palustris", type: "flowers", wild: "t863" })), dry = careOf(plant({ species: "Saponaria ocymoides", type: "flowers", wild: "t274" })), middle = careOf(plant({ species: "Papaver rhoeas", type: "flowers", wild: "t475" }))
  expect([wet.kind, middle.kind, dry.kind]).toEqual(["thirsty", "normal", "dry"])
  expect(wet.days).toBeLessThan(middle.days)
  expect(dry.days).toBeGreaterThan(middle.days)
  expect(middle.light).toBe("sun")
  expect(careOf(plant({ species: "Nulla nulla", type: "flowers", wild: "t534" })).light).toBe("half")
})

test("without a species everything is as its type says, and without a type a middle value", () => {
  for (const type of TYPES) {
    const c = careOf(plant({ type })), b = BASE[type]
    expect(c, type).toMatchObject({ level: "type", kind: b.kind, days: b.days, from: b.from, shelter: b.shelter, pets: null })
    // the most frequent among the common plants of that type
    const lights = (Object.values(COMMON) as Common[]).filter((x) => x.type === type).map((x) => x.light), count = (l: unknown) => lights.filter((x) => x === l).length
    expect(count(c.light), `${type}: ${c.light}`).toBe(Math.max(...lights.map(count)))
    const feeds = (Object.values(COMMON) as Common[]).filter((x) => x.type === type).map((x) => JSON.stringify(x.feed)), told = feeds.filter((f) => f !== "null"), often = (f: string) => told.filter((x) => x === f).length
    const best = Math.max(...told.map(often)), agreed = best > 1 && best * 3 > told.length ? best : 0
    expect(c.feed ? often(JSON.stringify(c.feed)) : 0, `${type}: ${JSON.stringify(c.feed)}`).toBe(agreed)
  }
  expect(careOf(plant())).toMatchObject({ level: "none", kind: "normal", light: null, feed: null, pets: null })
  // even then, where it grows says something
  expect(careOf(plant({ species: "Nymphaea alba", wild: "t975" }))).toMatchObject({ level: "none", kind: "thirsty" })
})

test("the prediction and the warning of frost use the plant's own values", () => {
  const day = (p: Partial<Plant>) => baseOf(plant(p), balcony)
  expect(day({ species: "Lithops lesliei", type: "succulent" })).toMatchObject({ level: "species", kind: "dry" })
  expect(day({ species: "Hoya kerrii", type: "climber", wild: "w" }).level).toBe("genus")
  // a rose drinks less than what is usual of shrubs, a zamioculcas much less than foliage plants
  expect(day({ species: "Zamioculcas zamiifolia" }).days).toBeGreaterThan(day({ type: "tropical" }).days * 1.4)
  const night = dayNumber("2027-11-10"), s = sky([{ id: isoDay(night), rev: 1, et0: 1, rain: 0, radiation: 5, tmin: 3, tmax: 12 }], { lat: 45, tz: "Europe/Rome" })
  const out = [plant({ id: "geum", species: "Geum rivale", type: "flowers", wild: "t754" }), plant({ id: "basil", species: "Ocimum basilicum", type: "herb" }), plant({ id: "flower", type: "flowers" })]
  expect(cold(out, new Map([["p", balcony]]), new Map(), s, night).map((p) => p.id)).toEqual(["basil", "flower"])
})

test("south of the equator the months turn round", () => {
  expect(monthsAt([3, 9], 45)).toEqual([3, 9])
  expect(monthsAt([3, 9], null)).toEqual([3, 9])
  expect(monthsAt([3, 9], -34)).toEqual([9, 3])
  expect(monthsAt([6, 12], -34)).toEqual([12, 6])
})

test("what the server takes for a species is every name of Kew's list, and nothing else", () => {
  const genera = parse(gunzipSync(readFileSync("catalogue/species.txt.gz")).toString()), bad: string[] = []
  let all = 0
  for (const g of genera) for (const is of starting([g], g.name, Infinity)) { all++; if (typeof is !== "object" || !isSpecies(is.species) || !(is.wild === "" || isWild(is.wild))) bad.push(JSON.stringify(is)) }
  expect(all).toBeGreaterThan(360_000)
  expect(bad.slice(0, 10)).toEqual([])
  for (const name of Object.keys(COMMON)) expect(isSpecies(name), name).toBe(true)
  for (const no of ["", "hoya kerrii", "Hoya <b>", "Hoya kerrii alba rosa viola", "Hoya kerrii; DROP", `Hoya ${"a".repeat(80)}`, 7, null]) expect(isSpecies(no), String(no)).toBe(false)
  for (const no of ["", "z", "t65", "654t", "t6543", 4]) expect(isWild(no), String(no)).toBe(false)
}, 60_000)
