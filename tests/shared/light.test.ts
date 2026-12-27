// How much light a place gives, and whether it is right for a plant.
import { expect, test } from "vitest"
import { fit, mayStand, shineOf } from "../../shared/light.ts"
import { FACES, type Place, type Plant } from "../../shared/types.ts"

const place = (p: Partial<Place>): Place => ({ id: "p", rev: 1, name: "Posto", kind: "room", faces: null, sun: null, rain: 0, soil: null, position: 1, removed: 0, ...p })
const NORTH = 45, SOUTH = -34, room = (faces: Place["faces"], lat: number | null = NORTH) => shineOf(place({ faces }), lat)

test("a room by the side its window faces, turned round in the south of the world", () => {
  expect(FACES.map((f) => room(f))).toEqual(["dim", "dim", "side", "sunny", "sunny", "sunny", "side", "dim"])
  expect(FACES.map((f) => room(f, SOUTH))).toEqual(["sunny", "sunny", "side", "dim", "dim", "dim", "side", "sunny"])
  expect(room("S", null)).toBe("sunny")
  expect(room(null)).toBeUndefined()
})

test("the hours someone has written weigh more than the side", () => {
  expect([0, 2, 4, 8].map((sun) => shineOf(place({ faces: "S", sun }), NORTH))).toEqual(["dim", "side", "sunny", "sunny"])
})

test("outside by the hours of sun, else nobody knows", () => {
  expect([0, 2, 3, 5, 6, 10].map((sun) => shineOf(place({ kind: "balcony", sun }), NORTH))).toEqual(["shade", "shade", "part", "part", "full", "full"])
  expect(shineOf(place({ kind: "balcony", faces: "S" }), NORTH)).toBeUndefined()
})

test("each plant in each light: only a clear mistake is said", () => {
  const poor = (light: Parameters<typeof fit>[0]) => (["dim", "side", "sunny", "shade", "part", "full"] as const).flatMap((s) => { const is = fit(light, s); return is.score ? [] : [`${s} ${is.much ? "too much" : "too little"}`] })
  expect(poor("sun")).toEqual(["dim too little", "shade too little"])
  expect(poor("part")).toEqual(["dim too little", "shade too little"])
  expect(poor("bright")).toEqual(["dim too little", "full too much"])
  expect(poor("half")).toEqual(["full too much"])
  expect(poor("low")).toEqual(["full too much"])
  // and each has a place that suits it
  for (const light of ["sun", "part", "bright", "half", "low"] as const) expect(Math.max(...(["dim", "side", "sunny", "shade", "part", "full"] as const).map((s) => fit(light, s).score)), light).toBe(3)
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
