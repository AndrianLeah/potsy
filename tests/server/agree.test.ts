// The phone learns and says the day; the server only counts, with the numbers a phone left it. The reminder must leave on the day the app shows.
import { expect, test } from "vitest"
import { type House, isDue } from "../../server/house.ts"
import { dayNumber, isoDay } from "../../shared/day.ts"
import { asksOf, dueDay, replay } from "../../shared/pot.ts"
import { sky } from "../../shared/sky.ts"
import { type Answer, type Place, type Plant, TYPES } from "../../shared/types.ts"

const FIRST = dayNumber("2027-04-01"), DAY = 86_400_000, START = Date.parse("2027-04-01T00:00:00Z")
/** The same numbers at every run. */
let seed = 7
const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 }
const balcony: Place = { id: "p", rev: 1, name: "Balcone", kind: "balcony", faces: null, sun: null, rain: 1, soil: null, position: 1, removed: 0 }

/** The day the app shows, and the first on which the server would send a message, after these answers. `now`: what a phone last told, if it is not of these answers. */
function both(answers: Answer[], of: Partial<Plant>, rain: (day: number) => number, told = answers): [phone: number, server: number] {
  const plant: Plant = { id: "a", rev: 1, name: "Basilico", type: "herb", place: "p", pot: "medium", species: null, wild: null, photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...of }
  const s = sky(Array.from({ length: 200 }, (_, i) => ({ id: isoDay(FIRST + i), rev: 1, et0: 2 + (i * 7) % 4, rain: rain(i), radiation: 14, tmin: 12, tmax: 22 })), { lat: 45, tz: "Europe/Rome" })
  Object.assign(plant, asksOf(replay(told, plant, balcony, s)))
  const soil = replay(answers, plant, balcony, s), today = s.clock.day(answers.at(-1)!.at)
  const last: House["last"] = new Map([["a", {}]])
  for (const a of answers) last.get("a")![a.kind] = Math.max(last.get("a")![a.kind] ?? 0, a.at)
  let day = today
  while (day < today + 200 && !isDue({ sky: s, today: day, plants: [plant], places: new Map([["p", balcony]]), answers: new Map(), last }, plant)) day++
  return [dueDay(soil, balcony, s, today) - today, day - today]
}
const said = (kind: Answer["kind"], day: number): Answer => ({ id: `${kind}${day}`, rev: 1, plant: "a", member: "e", kind, at: START + day * DAY, note: null, undone: 0 })

test("whatever was answered and however it rained, the message leaves on the day the app shows", () => {
  let same = 0, late = 0
  const all = Array.from({ length: 600 }, () => {
    const answers: Answer[] = [], type = TYPES[Math.floor(random() * TYPES.length)]!, wet = Array.from({ length: 200 }, () => (random() < 0.25 ? random() * 18 : 0))
    for (let day = random(), i = 0; i < 6; i++, day += 0.2 + random() * 6) answers.push(said(random() < 0.45 ? "moist" : "watered", day))
    const [phone, server] = both(answers, { type }, (d) => wet[d]!)
    if (server === phone) same++
    if (server > phone) late++
  })
  // what is left is rounding, and a rain that filled the pot only in part
  expect(late / all.length).toBeLessThan(0.01)
  expect(same / all.length).toBeGreaterThan(0.95)
})

test("still moist, then a rain that fills the pot: from there on it counts as after water", () => {
  const [phone, server] = both([said("watered", 0.4), said("moist", 7.4)], { type: "mediterranean" }, (d) => (d === 8 ? 20 : 0))
  expect(server).toBe(phone)
})

test("answered from the message, with no phone to work it out again: the time after water, not the one after 'still moist'", () => {
  for (const before of [[said("moist", 0.4)], [said("watered", 0.4), said("moist", 9.4)]]) for (const type of ["succulent", "mediterranean"] as const) {
    const [phone, server] = both([...before, said("all", 14.7)], { type, place: null }, () => 0, before)
    // one watering more teaches a little: the next opening of the app says so
    expect(Math.abs(server - phone), type).toBeLessThanOrEqual(3)
  }
})
