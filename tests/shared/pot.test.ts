import { expect, test } from "vitest"
import { TYPES, type Answer, type Place, type Plant, POTS, type Weather } from "../../shared/types.ts"
import { baseOf } from "../../shared/base.ts"
import { dayNumber, isoDay } from "../../shared/day.ts"
import { askOf, dueDay, likely, PLANNED, replay, strip, why } from "../../shared/pot.ts"
import { sky } from "../../shared/sky.ts"

const HOME = { lat: 45.46, tz: "Europe/Rome" }, FIRST = "2027-03-01", DAY = 86_400_000
const weather = (w: (i: number) => Partial<Weather> = () => ({})): Weather[] => Array.from({ length: 200 }, (_, i) => ({ id: isoDay(dayNumber(FIRST) + i), rev: 1, et0: 3.5, rain: 0, radiation: 14, tmin: 12, tmax: 22, ...w(i) }))
const plain = sky(weather(), HOME)
const balcony: Place = { id: "p", rev: 1, name: "Balcone", kind: "balcony", faces: null, sun: null, rain: 0, soil: null, position: 1, removed: 0 }
const plant = (p: Partial<Plant> = {}): Plant => ({ id: "a", rev: 1, name: "Basilico", type: "mediterranean", place: "p", pot: "medium", species: null, wild: null, photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
/** The answer given on day n at ten in the morning. */
const said = (kind: Answer["kind"], n: number, more: Partial<Answer> = {}): Answer => ({ id: `${kind}${n}`, rev: 1, plant: "a", member: "e", kind, at: Date.parse(`${FIRST}T09:00:00Z`) + n * DAY, undone: 0, note: null, ...more })
const look = (answers: Answer[], { p = plant(), where = balcony as Place | undefined, s = plain } = {}) => replay(answers, p, where, s)
const today = (n: number) => dayNumber(FIRST) + n
const due = (answers: Answer[], n: number, o: Parameters<typeof look>[1] = {}) => dueDay(look(answers, o), o.where ?? balcony, o.s ?? plain, today(n)) - today(0)

test("every type has a base, each with a doubt, and an unknown one the widest", () => {
  for (const type of TYPES) for (const pot of POTS) for (const kind of ["room", "balcony", "garden"] as const) {
    const b = baseOf(plant({ type, pot }), { ...balcony, kind })
    expect(b.days, `${type} ${pot} ${kind}`).toBeGreaterThan(0.4)
    expect(b.days).toBeLessThan(90)
    expect(b.level).toBe("type")
  }
  expect(baseOf(plant({ type: null }), undefined)).toMatchObject({ level: "family", kind: "normal" })
  const days = (p: Partial<Plant>, where = balcony) => baseOf(plant(p), where).days
  expect(days({ pot: "small" })).toBeLessThan(days({ pot: "large" }))
  expect(days({}, { ...balcony, sun: 0 })).toBeGreaterThan(days({}, { ...balcony, sun: 8 }))
  expect(days({ type: "succulent" })).toBeGreaterThan(days({ type: "herb" }) * 4)
})

test("the first dates come from the base, and the answers move them", () => {
  const first = due([said("watered", 0)], 0)
  expect(first).toBeGreaterThan(3)
  expect(first).toBeLessThan(9)
  // always moist when the app thought it was dry: later. Always dry sooner: earlier
  const slow = [said("watered", 0), said("moist", 7), said("moist", 9), said("watered", 11), said("moist", 18), said("moist", 20), said("watered", 22)]
  const fast = [said("watered", 0), said("watered", 3), said("watered", 6), said("watered", 9), said("watered", 12)]
  expect(due(slow, 22) - 22).toBeGreaterThan(first + 1)
  expect(due(fast, 12) - 12).toBeLessThan(first)
  expect(look(slow).learnt).toBe(2)
  expect(look(fast).learnt).toBe(4)
})

test("still moist puts it off, at least until tomorrow", () => {
  const before = [said("watered", 0)], when = due(before, 0)
  const after = due([...before, said("moist", when)], when)
  expect(after).toBeGreaterThan(when)
  expect(after).toBeLessThan(when + 6)
})

test("the order in which answers arrive does not matter", () => {
  const all = [said("watered", 0), said("moist", 4), said("watered", 6), said("moist", 10), said("all", 13), said("watered", 18)]
  const [a, b] = [look(all), look([all[4]!, all[1]!, all[5]!, all[0]!, all[3]!, all[2]!])]
  expect(b).toEqual(a)
  expect(askOf(b)).toBe(askOf(a))
})

test("two people water the same plant: it teaches once, and the days count from the last", () => {
  const once = [said("watered", 0), said("watered", 6)]
  const twice = [...once, said("watered", 6, { id: "z", member: "b", at: said("watered", 6).at + 5 * 3_600_000 })]
  expect(askOf(look(twice))).toBe(askOf(look(once)))
  expect(look(twice).learnt).toBe(1)
  expect(look(twice).since).toBe(twice[2]!.at)
  // in the evening and again the next morning: today it has nothing more to be asked about
  const again = [...once, said("watered", 6, { id: "y", at: said("watered", 6).at + 10 * 3_600_000 }), said("watered", 6, { id: "z", at: said("watered", 6).at + 21 * 3_600_000 })], hot = sky(weather(() => ({ et0: 9 })), HOME)
  expect(due(again, 7, { s: hot })).toBeGreaterThan(7)
  expect(strip(look(again, { s: hot }), balcony, hot, today(7)).find((d) => d.day === today(7))!.soil).toBe("watered")
})

test("a pause of months teaches nothing, and neither does a wrong clock", () => {
  const usual = [said("watered", 100), said("watered", 106)], fresh = look(usual)
  expect(askOf(look([said("watered", 0), ...usual]))).toBeCloseTo(askOf(fresh), 5)
  expect(askOf(look([said("watered", 0, { at: 5 }), ...usual]))).toBeCloseTo(askOf(fresh), 5)
  expect(look([said("moist", 0, { at: 5 })]).since).toBeNull()
})

test("answers taken back are as if never given", () => {
  expect(look([said("watered", 0), said("watered", 5, { undone: 1 })])).toEqual(look([said("watered", 0)]))
})

test("never watered as far as we know: now, and after still moist in a while", () => {
  expect(due([], 10)).toBe(10)
  const later = due([said("moist", 10)], 10)
  expect(later).toBeGreaterThan(10)
  expect(later).toBeLessThan(16)
  expect(look([]).since).toBeNull()
  expect(likely(look([]), balcony, plain, today(10))).toBeLessThan(0.8)
})

test("a hot week brings the date forward, a cool one puts it off, a room hardly notices", () => {
  const hot = sky(weather(() => ({ et0: 6, radiation: 24 })), HOME), cool = sky(weather(() => ({ et0: 1.2, radiation: 5 })), HOME), one = [said("watered", 0)]
  expect(due(one, 0, { s: hot })).toBeLessThan(due(one, 0))
  expect(due(one, 0, { s: cool })).toBeGreaterThan(due(one, 0) + 3)
  const room = { ...balcony, kind: "room" as const }
  expect(Math.abs(due(one, 0, { s: hot, where: room }) - due(one, 0, { where: room }))).toBeLessThanOrEqual(3)
})

test("rain that is coming lets a plant wait, only where it falls", () => {
  const one = [said("watered", 0)], when = due(one, 0), wet = sky(weather((i) => (i === when ? { rain: 12 } : {})), HOME), open = { ...balcony, rain: 1 as const }
  expect(due(one, when - 1, { s: wet })).toBe(when)
  expect(due(one, when - 1, { s: wet, where: open })).toBeGreaterThan(when + 2)
})

test("its date can be asked for years ahead without ever hanging", () => {
  const cactus = plant({ type: "succulent", pot: "ground" }), winter = sky(weather(() => ({ et0: 0 })), HOME)
  expect(due([said("watered", 0)], 0, { p: cactus, s: winter })).toBeLessThanOrEqual(400)
  // back after a year: it is due today, not in the past
  expect(due([said("watered", 0)], 365)).toBe(365)
})

test("repotting widens the doubt and starts the comparison again", () => {
  const all = Array.from({ length: 12 }, (_, i) => said("watered", i * 6)), s = look(all), r = look([...all, said("repotted", 67)])
  expect(s.past.length).toBeGreaterThan(8)
  expect(r.past).toEqual([])
  expect(r.since).toBe(s.since)
})

test("the lines of why add up, whatever the plant", () => {
  let seed = 7
  const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * n) }
  for (let k = 0; k < 200; k++) {
    const answers: Answer[] = []
    for (let n = 0, i = 0; i < rnd(9) + 1; i++) { answers.push(said(rnd(3) ? "watered" : "moist", n, { id: String(i) })); n += rnd(9) + 1 }
    const s = sky(weather(() => ({ et0: rnd(60) / 10, radiation: rnd(28), rain: rnd(8) ? 0 : rnd(20) })), HOME)
    const p = plant({ type: rnd(5) ? TYPES[rnd(15)]! : null, pot: POTS[rnd(5)]! }), where = { ...balcony, rain: rnd(2) as 0 | 1, kind: (["room", "balcony", "garden"] as const)[rnd(3)]! }
    const soil = replay(answers, p, where, s), w = why(soil, where, s, today(100))
    if (soil.since === null) { expect(w).toBeNull(); continue }
    expect(w!.base + w!.pot + w!.weather).toBe(w!.total)
    expect(w!.base).toBeGreaterThanOrEqual(1)
    for (const n of Object.values(w!)) expect(Number.isInteger(n)).toBe(true)
  }
})

test("seven days of soil, with today among them", () => {
  const one = [said("watered", 0)], when = due(one, 0), days = strip(look(one), balcony, plain, today(when))
  expect(days).toHaveLength(7)
  expect(days.map((x) => x.day)).toEqual(Array.from({ length: 7 }, (_, i) => days[0]!.day + i))
  expect(days.find((x) => x.day === today(when))!.soil).toBe("check")
  expect(days.at(-1)).toEqual({ day: today(when + 2), soil: "dry" })
  expect(strip(look(one), balcony, plain, today(0))[0]).toEqual({ day: today(0), soil: "watered" })
  // full to low, never back up without water
  const order = ["watered", "full", "half", "low", "check", "dry"], seen = strip(look(one), balcony, plain, today(1)).map((x) => order.indexOf(x.soil))
  expect(seen).toEqual([...seen].sort((a, b) => a - b))
})

test("all watered in one tap teaches less than one by one: nobody felt each pot", () => {
  const rounds = (kind: "watered" | "all") => askOf(look([0, 2, 4, 6].map((n) => said(kind, n))))
  expect(rounds("all")).toBeGreaterThan(rounds("watered") * 1.1)
  expect(look([0, 2, 4, 6].map((n) => said("all", n))).learnt).toBe(3)
})

test("never asked twice on the same day, however fast it dries", () => {
  const lettuce = plant({ type: "leafveg", pot: "small" }), hot = sky(weather(() => ({ et0: 9 })), HOME)
  expect(due([said("watered", 0)], 0, { p: lettuce, s: hot })).toBe(1)
  expect(due([said("watered", 0), said("moist", 1)], 1, { p: lettuce, s: hot })).toBe(2)
})

test("a pot filled by rain is as if just watered, whatever was said before", () => {
  const open = { ...balcony, rain: 1 as const }, wet = sky(weather((i) => (i === 9 ? { rain: 20 } : {})), HOME), usual = due([said("watered", 0)], 0)
  expect(due([said("watered", 0), said("moist", 8)], 9, { where: open, s: wet })).toBeLessThanOrEqual(9 + usual + 1)
})

test("a new pot starts from what its neighbours have taught", () => {
  const alone = askOf(replay([said("watered", 0)], plant(), balcony, plain)), near = askOf(replay([said("watered", 0)], plant(), balcony, plain, -0.4))
  expect(near).toBeLessThan(alone * 0.85)
})

test("years of answers are replayed at once", () => {
  const all = Array.from({ length: 1000 }, (_, i) => said(i % 3 ? "watered" : "moist", i / 8, { id: String(i), at: said("watered", 0).at - i * 2 * DAY })), t = performance.now()
  look(all)
  expect(performance.now() - t).toBeLessThan(40)
})

test("the waterings planned for a holiday start the days again, and teach nothing", () => {
  const before = [said("watered", 0), said("watered", 6), said("watered", 12), said("watered", 18)], known = look(before)
  const planned = [said("all", 20, { note: PLANNED }), said("all", 22, { note: PLANNED }), said("all", 24, { note: PLANNED })]
  const back = look([...before, ...planned])
  expect(back.belief).toEqual(known.belief); expect(back.learnt).toBe(known.learnt)
  expect(back.since).toBe(planned.at(-1)!.at)
  // nobody saw the day of the last one either
  expect(look([...before, ...planned, said("watered", 27)]).belief).toEqual(known.belief)
  expect(look([...before, ...planned, said("watered", 27), said("watered", 30)]).learnt).toBe(known.learnt + 1)
})
