// How much light a place gives, and whether it is right for a plant.
import { expect, test } from "vitest"
import { fit, shineOf } from "../../shared/light.ts"
import { FACES, type Place } from "../../shared/types.ts"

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
  // what wants sun all day is not well in any room without it
  expect(poor("sun")).toEqual(["dim too little", "side too little", "shade too little"])
  expect(poor("part")).toEqual(["dim too little", "shade too little"])
  expect(poor("bright")).toEqual(["dim too little", "full too much"])
  expect(poor("half")).toEqual(["full too much"])
  expect(poor("low")).toEqual(["full too much"])
  // and each has a place that suits it
  for (const light of ["sun", "part", "bright", "half", "low"] as const) expect(Math.max(...(["dim", "side", "sunny", "shade", "part", "full"] as const).map((s) => fit(light, s).score)), light).toBe(3)
})
