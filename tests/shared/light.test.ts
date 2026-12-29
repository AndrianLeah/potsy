// How much light a place gives, and whether it is right for a plant.
import { expect, test } from "vitest"
import { dayNumber } from "../../shared/day.ts"
import { brightest, fit, mayStand, nearest, shineOf } from "../../shared/light.ts"
import { FACES, NEARS, type Place, type Plant } from "../../shared/types.ts"

const place = (p: Partial<Place>): Place => ({ id: "p", rev: 1, name: "Posto", kind: "room", faces: null, sun: null, rain: 0, soil: null, position: 1, removed: 0, ...p })
const NORTH = 45, SOUTH = -34, JUNE = dayNumber("2027-06-21"), DECEMBER = dayNumber("2027-12-21"), room = (faces: Place["faces"], lat: number | null = NORTH) => shineOf(place({ faces }), lat, JUNE)

test("a room by the side its window faces, turned round in the south of the world", () => {
  expect(FACES.map((f) => room(f))).toEqual(["dim", "dim", "side", "sunny", "sunny", "sunny", "side", "dim"])
  expect(FACES.map((f) => room(f, SOUTH))).toEqual(["sunny", "sunny", "side", "dim", "dim", "dim", "side", "sunny"])
  expect(room("S", null)).toBe("sunny")
  expect(room(null)).toBeUndefined()
})

test("further from the window there is less, whatever is written of its sun", () => {
  const at = (faces: Place["faces"]) => NEARS.map((near) => shineOf(place({ faces }), NORTH, JUNE, near))
  // Illinois: 300 foot-candles up to 1.5 m from a window to the south, 150 up to 3, 75 at 5; to the east 150 a few feet away, 75 up to 3 m; to the north 75 a few feet away
  expect([at("S"), at("E"), at("N")]).toEqual([["sunny", "side", "dim"], ["side", "soft", "dark"], ["dim", "dim", "dark"]])
  // hours nobody can tell in a room do not make a bright one dark
  expect(shineOf(place({ faces: "S", sun: 0 }), NORTH, JUNE)).toBe("sunny")
  expect([0, 2, 6].map((sun) => shineOf(place({ sun }), NORTH, JUNE))).toEqual([undefined, "side", "sunny"])
})

test("outside by the hours of sun of that day: written, or worked out from its side", () => {
  expect([0, 2, 3, 5, 6, 10].map((sun) => shineOf(place({ kind: "balcony", sun }), NORTH, JUNE))).toEqual(["shade", "shade", "part", "part", "full", "full"])
  expect((["S", "E"] as const).map((faces) => shineOf(place({ kind: "balcony", faces }), NORTH, JUNE))).toEqual(["full", "full"])
  expect((["E", "N"] as const).map((faces) => shineOf(place({ kind: "balcony", faces }), NORTH, DECEMBER))).toEqual(["shade", "shade"])
  expect(shineOf(place({ kind: "balcony" }), NORTH, JUNE)).toBeUndefined()
})

test("a place outside is called by its sunniest season: near the tropics the sun of June stands above the wall", () => {
  const balcony = (faces: Place["faces"], lat: number, more: Partial<Place> = {}) => brightest(place({ kind: "balcony", faces, ...more }), lat)
  expect(shineOf(place({ kind: "balcony", faces: "S" }), 35.7, JUNE)).not.toBe("full")
  expect([balcony("S", 35.7), balcony("S", 13.7), balcony("N", -33.9), balcony("S", NORTH), balcony("N", NORTH)]).toEqual(["full", "full", "full", "full", shineOf(place({ kind: "balcony", faces: "N" }), NORTH, JUNE)])
  expect(balcony("S", NORTH, { sun: 0 })).not.toBe("full")
  expect(brightest(place({ kind: "balcony" }), NORTH)).toBeUndefined()
})

test("each plant in each light: only a clear mistake is said", () => {
  const ALL = ["dark", "dim", "soft", "side", "sunny", "shade", "part", "full"] as const
  const poor = (light: Parameters<typeof fit>[0]) => ALL.flatMap((s) => { const is = fit(light, s); return is.score ? [] : [`${s} ${is.much ? "too much" : "too little"}`] })
  expect(poor("sun")).toEqual(["dark too little", "dim too little", "soft too little", "shade too little"])
  expect(poor("part")).toEqual(["dark too little", "dim too little", "soft too little", "shade too little"])
  expect(poor("bright")).toEqual(["dark too little", "dim too little", "full too much"])
  expect(poor("half")).toEqual(["dark too little", "full too much"])
  expect(poor("low")).toEqual(["full too much"])
  // some steps from a window to the east is not the best for a monstera, and no mistake either
  expect((["sun", "bright", "half", "low"] as const).map((light) => fit(light, "soft").score)).toEqual([0, 1, 2, 3])
  // and each has a place that suits it
  for (const light of ["sun", "part", "bright", "half", "low"] as const) expect(Math.max(...ALL.map((s) => fit(light, s).score)), light).toBe(3)
})

test("where in a room a plant is best, by its window", () => {
  const best = (light: Parameters<typeof fit>[0], faces: Place["faces"]) => nearest(light, place({ faces }), NORTH, JUNE)
  expect(best("sun", "S")).toMatchObject({ near: "window" })
  expect(best("bright", "S")).toMatchObject({ near: "near", fit: { score: 3 } })
  expect(best("low", "S")).toMatchObject({ near: "far", fit: { score: 3 } })
  expect(best("bright", "N")).toMatchObject({ near: "window", fit: { score: 0 } })
  expect(best("bright", null)).toBeUndefined()
})

test("where it may stand: what lives outside never in a room, what minds the cold outside only while the nights are warm", () => {
  const plant = (p: Partial<Plant>) => ({ id: "a", rev: 1, name: "Pianta", type: null, species: null, wild: null, place: "p", pot: "medium", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p }) as Plant
  const ficus = plant({ type: "tropical" }), basil = plant({ type: "herb" }), lavender = plant({ species: "Lavandula angustifolia", type: "mediterranean" }), room = place({}), balcony = place({ kind: "balcony" })
  expect([ficus, basil, lavender].map((p) => mayStand(p, room, NORTH, 1, 2, false))).toEqual(["always", undefined, undefined])
  expect([1, 4, 5, 9, 10].map((m) => mayStand(ficus, balcony, NORTH, m, 14, true))).toEqual([undefined, undefined, "warm", "warm", undefined])
  expect([1, 4, 5, 9, 10, 12].map((m) => mayStand(basil, balcony, SOUTH, m, 14, false))).toEqual(["warm", undefined, undefined, undefined, undefined, "warm"])
  // a cold night in May
  expect([mayStand(ficus, balcony, NORTH, 5, 8, true), mayStand(ficus, balcony, NORTH, 5, undefined, true)]).toEqual([undefined, "warm"])
  // it bears the frost of here, but not any frost
  expect([mayStand(lavender, balcony, NORTH, 1, 0, false), mayStand(lavender, balcony, NORTH, 1, -30, false)]).toEqual(["always", undefined])
  // one that has lived indoors goes to another room, or out when it is warm: not from there into the frost
  expect([mayStand(lavender, room, NORTH, 1, 0, true), ...[1, 4, 5, 9, 10].map((m) => mayStand(lavender, balcony, NORTH, m, 14, true))]).toEqual(["always", undefined, undefined, "always", "always", undefined])
})
