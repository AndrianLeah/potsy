import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { COMMON } from "../../shared/common.ts"
import { shelterOf } from "../../shared/base.ts"
import { CROPS, clashes, cropOf, outFrom, paceOf, stageOf, took, windows } from "../../shared/crops.ts"
import { dayNumber as d, isoDay } from "../../shared/day.ts"
import { baseThen, replay } from "../../shared/pot.ts"
import { sky } from "../../shared/sky.ts"
import type { Answer, Home, Place, Plant, Weather } from "../../shared/types.ts"

const at = (lat: number, last: number | null, late: number | null, first: number | null) => ({ lat, frost_last: last, frost_late: late, frost_first: first })
const MILANO = at(45.46, 79, 93, 327), HELSINKI = at(60.17, 118, 133, 294), SYDNEY = at(-33.87, 0, 0, 0), HOME = { lat: 45.46, tz: "Europe/Rome" } as Home
const show = (species: string, home: Parameters<typeof windows>[1], day: string) => windows(CROPS[species]!, home, d(day)).slice(0, 2).map((w) => `${w.how} ${isoDay(w.from)} ${isoDay(w.to)}`)

test("the windows of each crop follow the frost of the place", () => {
  // what bears no frost waits for a late year, the others for the usual one
  expect(show("Solanum lycopersicum", MILANO, "2027-01-20")).toEqual(["bed 2027-02-13 2027-03-06", "out 2027-04-10 2027-06-05"])
  expect(show("Lathyrus oleraceus", MILANO, "2027-01-20")[0]).toBe("out 2027-02-06 2027-02-27")
  expect(show("Solanum lycopersicum", HELSINKI, "2027-01-20")[1]).toBe("out 2027-05-20 2027-07-15")
  // garlic goes in around the first frost
  expect(show("Allium sativum", MILANO, "2027-06-01")[0]).toBe("out 2027-11-02 2027-11-30")
  // beans go on until the summer
  expect(show("Phaseolus vulgaris", MILANO, "2027-05-01")[0]).toBe("out 2027-04-03 2027-08-17")
})

test("no window is upside down, empty or far away, wherever the home is", () => {
  const homes = [MILANO, HELSINKI, SYDNEY, at(-45, 262, 275, 144), at(1.3, 0, 0, 0), at(45, null, null, null), at(-34, null, null, null), at(41.9, 48, 85, 0), at(69, 165, 175, 230), { lat: null, frost_last: null, frost_late: null, frost_first: null }]
  for (const home of homes) for (const [name, crop] of Object.entries(CROPS)) for (const day of ["2027-01-01", "2027-04-13", "2027-08-20", "2027-12-31"]) {
    const list = windows(crop, home, d(day)), about = `${name} ${home.lat} ${day}`
    expect(list.length, about).toBeGreaterThan(0)
    expect(list[0]!.from - d(day), about).toBeLessThan(366)
    for (const [i, w] of list.entries()) {
      expect(w.to - w.from, about).toBeGreaterThanOrEqual(0); expect(w.to - w.from, about).toBeLessThan(260); expect(w.to, about).toBeGreaterThanOrEqual(d(day))
      expect(w.from, about).toBeGreaterThanOrEqual(list[i - 1]?.from ?? 0)
    }
  }
  // in the south the spring is in September
  expect(show("Solanum lycopersicum", SYDNEY, "2027-07-01")[0]!.slice(4, 11)).toBe("2027-06")
  expect(show("Solanum lycopersicum", at(-45, 262, 275, 144), "2027-07-01")[1]!.slice(4, 11)).toBe("2027-10")
})

test("a seedling has a day to go out that comes, also when it is late: none waits in its pot for the next year", () => {
  const out = (species: string, sown: string, home = MILANO) => isoDay(outFrom(CROPS[species]!, home, d(sown)))
  expect(out("Solanum lycopersicum", "2027-03-06")).toBe("2027-04-10")
  // the time to do it has begun: three weeks after the seed
  expect(out("Lactuca sativa", "2027-03-10")).toBe("2027-03-31")
  // too late for this year's, too early for the next: as soon as it can
  expect(out("Solanum lycopersicum", "2027-05-25")).toBe("2027-06-15")
  expect(out("Lactuca sativa", "2027-05-01")).toBe("2027-05-22")
  for (const home of [MILANO, HELSINKI, SYDNEY, at(-45, 262, 275, 144)]) for (const [name, crop] of Object.entries(CROPS)) for (let day = d("2027-01-01"); crop.bed && day < d("2028-01-01"); day += 9) {
    const wait = outFrom(crop, home, day) - day
    expect(wait, `${name} ${isoDay(day)}`).toBeGreaterThanOrEqual(21); expect(wait, `${name} ${isoDay(day)}`).toBeLessThanOrEqual(90)
  }
})

const NOON = (iso: string) => Date.parse(`${iso}T10:00:00Z`)
const plant = (p: Partial<Plant> = {}): Plant => ({ id: "a", rev: 1, name: "Pomodori", type: "fruitveg", species: "Solanum lycopersicum", wild: null, place: "p", pot: "ground", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
const garden: Place = { id: "p", rev: 1, name: "Orto", kind: "garden", faces: null, sun: null, rain: 1, soil: null, position: 1, removed: 0 }
let n = 0
const said = (kind: Answer["kind"], day: string): Answer => ({ id: `a${n++}`, rev: 1, plant: "a", member: "e", kind, at: NOON(day), undone: 0, note: null })
/** Without weather: the season of Milano. */
const s = sky([], HOME), stage = (p: Plant, answers: Answer[], day: string, pace = 1) => stageOf(p, answers, garden, s, d(day), pace)

test("from the seedbed to the plate", () => {
  const sown = said("sown", "2027-02-20"), planted = said("planted", "2027-04-25"), young = plant({ pot: "small" })
  expect(stage(young, [sown], "2027-04-01")).toMatchObject({ step: "bed", sown: d("2027-02-20") }); expect(stage(young, [sown], "2027-04-01")!.ripe).toBeUndefined()
  // 65 to 80 days from when they are planted out
  const is = stage(plant(), [planted, sown], "2027-05-01")!
  expect(is).toMatchObject({ step: "new", planted: d("2027-04-25") })
  expect(is.ripe! - d("2027-04-25")).toBeGreaterThan(70); expect(is.ripe! - d("2027-04-25")).toBeLessThan(76)
  expect(stage(plant(), [planted, sown], "2027-05-25")!.step).toBe("grows")
  expect(stage(plant(), [planted, sown], "2027-06-15")!.step).toBe("flower")
  expect(stage(plant(), [planted, sown], isoDay(is.ripe!))!.step).toBe("ready")
  expect(stage(plant(), [said("harvested", "2027-07-01"), planted, sown], "2027-07-02")).toMatchObject({ step: "ready", picked: 1, last: d("2027-07-01") })
  // onions swell; what has no date has no stage, and what is no crop neither
  expect(stage(plant({ species: "Allium cepa", type: "rootveg" }), [said("planted", "2027-03-01")], "2027-05-10")!.step).toBe("swell")
  expect(stage(plant(), [], "2027-05-01")).toBeUndefined(); expect(stage(plant({ species: "Monstera deliciosa", type: "climber" }), [planted], "2027-05-01")).toBeUndefined()
})

test("seedlings from the shop are ahead, what was sown straight is behind, and winter is slow", () => {
  const ripe = (species: string, answers: Answer[], more: Partial<Plant> = {}) => { const from = Math.min(...answers.map((a) => a.at)); return stage(plant({ species, type: null, ...more }), answers, "2027-06-01")!.ripe! - Math.floor(from / 86_400_000) }
  const lettuce = ripe("Lactuca sativa", [said("sown", "2027-05-01")])
  expect(ripe("Lactuca sativa", [said("planted", "2027-05-01")])).toBeLessThan(lettuce - 20)
  expect(ripe("Lactuca sativa", [said("sown", "2026-10-15")])).toBeGreaterThan(lettuce + 60)
  expect(ripe("Solanum lycopersicum", [said("sown", "2027-05-01")])).toBeGreaterThan(100)
  // its days already have a winter in them
  expect(ripe("Allium sativum", [said("planted", "2026-11-01")])).toBeLessThan(262)
})

test("impossible dates do no harm", () => {
  const list = [[said("planted", "2027-04-01"), said("sown", "2027-05-01")], [said("harvested", "2027-03-01"), said("planted", "2027-04-01")], [said("sown", "2029-01-01")], [said("harvested", "2027-05-01")]]
  for (const answers of list) { const is = stage(plant(), answers, "2027-05-10"); if (is?.ripe !== undefined) expect(Number.isFinite(is.ripe)).toBe(true) }
  expect(stage(plant(), list[3]!, "2027-05-10")).toMatchObject({ step: "ready", picked: 1 })
})

test("what was picked here corrects the days of the next one, not by much at a time", () => {
  const early = [said("planted", "2026-05-01"), said("harvested", "2026-06-15")], share = took(plant(), early, garden, s)!
  expect(share).toBeLessThan(0.7); expect(took(plant(), [said("planted", "2026-05-01")], garden, s)).toBeUndefined()
  expect(paceOf([])).toBe(1)
  const pace = paceOf([share])
  expect(pace).toBeLessThan(0.9); expect(pace).toBeGreaterThan(share)
  expect(paceOf([9, 9, 9, 9])).toBeLessThanOrEqual(1.6)
  const usual = stage(plant(), [said("planted", "2027-05-01")], "2027-05-02")!.ripe!
  expect(stage(plant(), [said("planted", "2027-05-01")], "2027-05-02", pace)!.ripe).toBeLessThan(usual)
})

const flat = sky(Array.from({ length: 300 }, (_, i): Weather => ({ id: isoDay(d("2027-03-01") + i), rev: 1, et0: 3.5, rain: 0, radiation: 14, tmin: 12, tmax: 22 })), HOME)
const base = (p: Plant, answers: Answer[], place: Place = garden) => replay(answers, p, place, flat).base

test("in the ground a crop drinks by its age, by the soil and by how deep its roots go", () => {
  const water = (day: string) => said("watered", day), sown = said("sown", "2027-04-01"), beans = plant({ species: "Phaseolus vulgaris" })
  // in flower they take more than twice as much as when they come up, and by then the roots go deeper too
  const small = base(beans, [sown, water("2027-04-05")]), flower = base(beans, [sown, water("2027-05-10")])
  expect(small).toBeGreaterThan(2); expect(flower).toBeLessThan(9)
  const lettuce = plant({ species: "Lactuca sativa", type: "leafveg" }), old = [said("planted", "2027-04-01"), water("2027-05-10")]
  expect(base(lettuce, old)).toBeLessThan(base(plant(), old))
  expect(base(lettuce, old, { ...garden, soil: "sand" })).toBeLessThan(base(lettuce, old) * 0.7)
  // a raised bed is only so deep
  expect(base(plant({ pot: "bed" }), old)).toBeLessThan(base(plant(), old))
  // in a pot it is as every other plant, and a rose in the ground too
  expect(base(plant({ pot: "large" }), old)).toBe(base(plant({ pot: "large" }), []))
  const rose = plant({ species: "Rosa chinensis", type: "shrub" })
  expect(base(rose, old)).toBe(base(rose, []))
})

test("before a holiday a crop counts for its age of that day, not for that of the last thing written about it", () => {
  const lettuce = plant({ species: "Lactuca sativa", type: "leafveg" }), planted = [said("planted", "2027-04-01")]
  const then = baseThen(lettuce, planted, garden, flat, NOON("2027-05-10"))
  expect(then).toBeGreaterThan(2 * base(lettuce, planted))
  expect(then).toBe(base(lettuce, [...planted, said("watered", "2027-05-10")]))
  // what is no crop is always the same
  expect(baseThen(plant({ species: "Rosa chinensis", type: "shrub" }), [], garden, flat, NOON("2027-05-10"))).toBe(base(plant({ species: "Rosa chinensis", type: "shrub" }), []))
})

test("the same family does not come back to the same soil for three years", () => {
  const was = (species: string, ended: string, more = {}) => plant({ id: species, name: species, species, ended: NOON(ended), ...more }), tomato = plant()
  const past = [was("Capsicum annuum", "2026-10-01"), was("Lactuca sativa", "2026-10-01"), was("Solanum tuberosum", "2023-09-01")]
  expect(clashes(cropOf(tomato)!, past, NOON("2027-04-13")).map((p) => p.species)).toEqual(["Capsicum annuum"])
  expect(clashes(cropOf(tomato)!, [was("Capsicum annuum", "2026-10-01", { pot: "large" })], NOON("2027-04-13"))).toEqual([])
})

test("every crop is a plant the app knows, and has its source written down", () => {
  const source = readFileSync("docs/research/garden.md", "utf8")
  expect(Object.keys(CROPS).length).toBeGreaterThanOrEqual(28)
  for (const [name, c] of Object.entries(CROPS)) {
    expect(Object.hasOwn(COMMON, name), name).toBe(true); expect(source, name).toContain(`| ${name} |`)
    expect(c.days[0], name).toBeLessThanOrEqual(c.days[1])
  }
  // another plant of the same genus and type grows the same way; one of another type does not
  expect(cropOf(plant({ species: "Brassica rapa", type: "leafveg" }))).toBe(CROPS["Brassica oleracea"]); expect(cropOf(plant({ species: "Allium giganteum", type: "bulb" }))).toBeUndefined()
  expect(cropOf(plant({ species: null }))).toBeUndefined()
})

test("broccoli, cauliflower and kohlrabi have a calendar and a cold limit of their own", () => {
  const all = ["Brassica oleracea", ...["italica", "botrytis", "gongylodes"].map((v) => `Brassica oleracea var. ${v}`)].map((species) => plant({ species, type: "leafveg", pot: "large" }))
  expect(all.map(shelterOf)).toEqual([-12, 5, 1, 1])
  // the ground keeps the roots of what bears frost a little warmer; it does nothing for what bears none
  expect(all.map((p) => shelterOf({ ...p, pot: "ground" }))).toEqual([-17, 5, 1, 1])
  for (const p of all) { expect(cropOf(p)).toBe(CROPS[p.species!]); expect(cropOf(p)).toMatchObject({ family: "cabbage" }) }
  expect(new Set(all.map((p) => JSON.stringify(cropOf(p)))).size).toBe(4)
})
