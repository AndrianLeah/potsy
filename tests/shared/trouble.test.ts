import { expect, test } from "vitest"
import { dayNumber as d, isoDay } from "../../shared/day.ts"
import { asksOf, replay } from "../../shared/pot.ts"
import { sky } from "../../shared/sky.ts"
import { ASKED, causes, open, ruled, signsOf, type Signs } from "../../shared/trouble.ts"
import type { Answer, Home, Place, Plant, Weather } from "../../shared/types.ts"

const NONE: Signs = { looks: 0, moist: 0, waters: 0, late: 0 }
const first = (symptom: keyof typeof ASKED, detail: string, signs: Partial<Signs> = {}, not: string[] = []) => causes(symptom, detail, { ...NONE, ...signs }, not)[0]

test("the case of the mockup: moist four times out of five, and old and new leaves yellow", () => {
  expect(first("yellow", "all", { looks: 5, moist: 4 })).toEqual({ cause: "wet", sign: "moist" })
})

test("every symptom has a cause also when nothing is known, and none twice", () => {
  for (const [symptom, details] of Object.entries(ASKED)) for (const detail of details) {
    const list = causes(symptom as keyof typeof ASKED, detail, NONE)
    expect(list.length, `${symptom} ${detail}`).toBeGreaterThan(0)
    expect(new Set(list.map((c) => c.cause)).size).toBe(list.length)
    expect(list.every((c) => c.sign === undefined), "no sign is made up").toBe(true)
  }
})

test("what the app knows moves the causes, and says why", () => {
  expect(first("yellow", "old")!.cause).toBe("age")
  expect(first("yellow", "old", { waters: 4, late: 3 })).toEqual({ cause: "dry", sign: "late" })
  expect(first("yellow", "old", { looks: 4, moist: 4 })).toEqual({ cause: "wet", sign: "moist" })
  expect(first("yellow", "all", { cold: 3 })).toEqual({ cause: "cold", sign: "cold" })
  expect(first("yellow", "new", { lime: true })).toEqual({ cause: "lime", sign: "hard" })
  // fluoride burns the tips and turns no leaf yellow; of a plant that bears it nobody blames it
  expect(first("tips", "none", { lime: false, fluor: true })).toEqual({ cause: "fluor", sign: "fluor" })
  expect(first("yellow", "new", { lime: false, fluor: true })!.cause).toBe("feed")
  expect(causes("tips", "none", { ...NONE, lime: true }).map((c) => c.cause)).not.toContain("fluor")
  expect(first("tips", "none", { faster: true })).toEqual({ cause: "pot", sign: "faster" })
  expect(first("limp", "moist", { out: true, hot: 33 })).toEqual({ cause: "heat", sign: "hot" })
  expect(first("limp", "moist", { repotted: 9 })).toEqual({ cause: "moved", sign: "repotted" })
  expect(first("slow", "none", { winter: true })).toEqual({ cause: "rest", sign: "winter" })
  expect(first("slow", "none", { winter: false })!.cause).not.toBe("rest")
  // what the finger says today is worth more than three weeks of answers
  expect(first("limp", "dry", { looks: 5, moist: 5 })!.cause).toBe("dry")
  expect(first("limp", "wet", { waters: 4, late: 4 })!.cause).toBe("wet")
  // no hot afternoon in winter
  expect(causes("limp", "moist", { ...NONE, winter: true }).map((c) => c.cause)).not.toContain("heat")
  expect(causes("limp", "moist", { ...NONE, winter: false }).map((c) => c.cause)).toContain("heat")
  // the air of a room is not that of a balcony
  expect(causes("tips", "none", { ...NONE, out: true }).map((c) => c.cause)).not.toContain("air")
})

test("a cause that did not help is out, and the next one comes first", () => {
  const signs = { looks: 5, moist: 4 }, [a, b] = causes("yellow", "all", { ...NONE, ...signs })
  expect(first("yellow", "all", signs, [a!.cause])).toEqual(b)
  // when all are out there is nothing left to say
  expect(causes("spots", "splash", NONE, causes("spots", "splash", NONE).map((c) => c.cause))).toEqual([])
})

const DAY = 86_400_000, NOON = Date.parse("2027-04-30T10:00:00Z")
const answer = (kind: Answer["kind"], days: number, note: string | null = null): Answer => ({ id: `${kind}${days}`, rev: 1, plant: "a", member: "e", kind, at: NOON - days * DAY, undone: 0, note })
const plant = (p: Partial<Plant> = {}): Plant => ({ id: "a", rev: 1, name: "Potos", type: "climber", species: null, wild: null, place: "p", pot: "medium", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
const place = (p: Partial<Place> = {}): Place => ({ id: "p", rev: 1, name: "Soggiorno", kind: "room", faces: null, sun: null, rain: 0, soil: null, position: 1, removed: 0, ...p })
const weather = (w: (day: string) => Partial<Weather> = () => ({})) => sky(Array.from({ length: 120 }, (_, i) => { const id = isoDay(d("2027-01-10") + i); return { id, rev: 1, et0: 3.5, rain: 0, radiation: 13.3, tmin: 12, tmax: 22, ...w(id) } }), HOME)
const HOME = { lat: 45.46, tz: "Europe/Rome", hardness: 32 } as Home
const signs = (answers: Answer[], p = plant(), where = place(), s = weather()) => signsOf(p, where, answers, replay(answers, p, where, s), s, HOME, NOON)

test("the signs come from the answers, the weather, the place and the water", () => {
  const moist = signs([answer("watered", 20), answer("moist", 15), answer("moist", 12), answer("moist", 10), answer("watered", 8), answer("moist", 2), answer("moist", 40)])
  expect(moist).toMatchObject({ looks: 5, moist: 4 })
  expect(signs([answer("watered", 60), answer("watered", 35), answer("watered", 10)])).toMatchObject({ waters: 2, late: 2 })
  expect(signs([answer("watered", 9), answer("repotted", 9)]).repotted).toBe(9)
  expect(signs([]).repotted).toBeUndefined()
  // a cold night counts for who stands in it
  const cold = weather((day) => (day === "2027-04-25" ? { tmin: 3 } : {}))
  expect(signs([], plant(), place({ kind: "balcony" }), cold).cold).toBe(3)
  expect(signs([], plant(), place(), cold).cold).toBeUndefined()
  expect(signs([], plant({ species: "Asplenium nidus", type: "fern" })).lime).toBe(true)
  expect(signs([], plant({ species: "Epipremnum aureum" })).lime).toBe(false)
  // hard water says nothing of the fluoride, nor does soft water; in the ground it does not gather
  for (const species of ["Chlorophytum comosum", "Goeppertia makoyana"]) expect(signs([], plant({ species })), species).toMatchObject({ lime: false, fluor: true })
  expect(signs([], plant({ species: "Epipremnum aureum" }))).not.toHaveProperty("fluor")
  expect(signs([], plant({ species: "Dracaena marginata", pot: "ground" }))).not.toHaveProperty("fluor")
  const soft = (species: string) => signsOf(plant({ species }), place(), [], replay([], plant({ species }), place(), weather()), weather(), { hardness: 8 }, NOON)
  expect([soft("Monstera deliciosa"), soft("Dracaena marginata")]).toMatchObject([{ lime: false }, { lime: false, fluor: true }])
  expect(signs([], plant(), place(), weather(() => ({ radiation: 4, tmax: 7 }))).winter).toBe(true)
})

test("a trouble waits for an answer, and what it was taken for changes when this pot is asked about", () => {
  const water = [answer("watered", 30), answer("watered", 23), answer("watered", 16)]
  expect(open(water)).toBeUndefined()
  const told = [...water, answer("trouble", 15, "yellow.all.wet")]
  expect(open(told)).toMatchObject({ symptom: "yellow", detail: "all", cause: "wet", at: NOON - 15 * DAY })
  expect(open([...told, answer("better", 1)])).toBeUndefined()
  expect(ruled(told, "yellow")).toEqual([])
  expect(ruled([...told, answer("same", 1)], "yellow")).toEqual(["wet"]); expect(ruled([...told, answer("same", 1)], "tips")).toEqual([])
  // broken by another version: as if nothing had been said
  expect(open([answer("trouble", 1, null)])).toBeUndefined(); expect(open([answer("trouble", 1, "purple.x.y")])).toBeUndefined()

  const ask = (list: Answer[]) => asksOf(replay(list, plant(), place(), weather())).ask!
  expect(ask(told)).toBeGreaterThan(ask(water) * 1.05)
  expect(ask([...told, answer("better", 1)])).toBe(ask(told))
  expect(ask([...told, answer("same", 1)])).toBe(ask(water))
  // "as before" is said of the last trouble, and only about that
  expect(ask([...told, answer("better", 10), answer("trouble", 8, "yellow.old.age"), answer("same", 1)])).toBe(ask(told))
  expect(ask([...water, answer("trouble", 15, "limp.dry.dry")])).toBeLessThan(ask(water) * 0.95)
  expect(ask([...water, answer("trouble", 15, "spots.splash.splash")])).toBe(ask(water))
})
