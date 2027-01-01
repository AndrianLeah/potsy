import { expect, test } from "vitest"
import { dayNumber as d, isoDay } from "../../shared/day.ts"
import { asksOf, replay } from "../../shared/pot.ts"
import { sky } from "../../shared/sky.ts"
import { feedFrom, lastOf } from "../../shared/feed.ts"
import { tagsOf } from "../../shared/tags.ts"
import { askOn, cases, CAUSES, CURES, nextOf, noteOf, quitOf, ruled, SIGNS, stepNote, stepsOf, timesOf, toldOf } from "../../shared/trouble.ts"
import type { Answer, Home, Place, Plant } from "../../shared/types.ts"

const DAY = 86_400_000, NOON = Date.parse("2027-04-30T10:00:00Z"), HOME = { lat: 45.46, tz: "Europe/Rome", hardness: 32 } as Home
let n = 0
const answer = (kind: Answer["kind"], days: number, note: string | null = null): Answer => ({ id: `${kind}${n++}`, rev: 1, plant: "a", member: "e", kind, at: NOON - days * DAY, undone: 0, note })
const plant: Plant = { id: "a", rev: 1, name: "Potos", type: "climber", species: null, wild: null, place: "p", pot: "medium", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0 }
const place: Place = { id: "p", rev: 1, name: "Soggiorno", kind: "room", faces: null, sun: null, rain: 0, soil: null, position: 1, removed: 0 }
const sunny = sky(Array.from({ length: 120 }, (_, i) => ({ id: isoDay(d("2027-01-10") + i), rev: 1, et0: 3.5, rain: 0, radiation: 13.3, tmin: 12, tmax: 22 })), HOME)
const dayOf = sunny.clock.day, TODAY = dayOf(NOON)
/** The tags of a plant in the room, or in the garden. */
const of = (species: string | null, type: Plant["type"], pot: Plant["pot"] = "medium", kind: Place["kind"] = pot === "ground" ? "garden" : "room") => tagsOf({ ...plant, species, type, pot }, { ...place, kind }, "Europe/Rome")
const ROOM = of(null, "climber"), GROUND = of(null, "shrub", "ground")
const does = (cause: Parameters<typeof stepsOf>[0], tags: ReadonlySet<string>) => stepsOf(cause, tags).map((s) => s.do)

test("the notes of before are read in today's words", () => {
  const read = (note: string) => { const t = toldOf({ id: "x", kind: "trouble", at: 1, note }); return t && [t.seen.join(" "), t.said.join(" "), t.cause].join(" / ") }
  // every sign and answer of the versions before, each with a cause it could have
  expect(Object.fromEntries(["yellow.old.age", "yellow.new.lime", "yellow.all.wet", "tips.sun.sun", "tips.draught.draught", "tips.none.fluor", "limp.dry.dry", "limp.wet.wet", "limp.moist.heat", "insects.soil.gnats", "insects.white.whitefly", "insects.cotton.mealybugs", "insects.webs.mites", "insects.shoots.aphids", "spots.ring.fungus", "spots.pale.sun", "spots.splash.splash", "slow.dim.light", "slow.moved.moved", "slow.none.rest"].map((w) => [w, read(w)]))).toEqual({
    "yellow.old.age": "yellow / old / age", "yellow.new.lime": "yellow / new / lime", "yellow.all.wet": "yellow / all / wet", "tips.sun.sun": "tips / sunny / sun", "tips.draught.draught": "tips / draught / draught", "tips.none.fluor": "tips / nonear / fluor",
    "limp.dry.dry": "limp / drysoil / dry", "limp.wet.wet": "limp / wetsoil / wet", "limp.moist.heat": "limp / moistsoil / heat", "insects.soil.gnats": "gnats /  / gnats", "insects.white.whitefly": "white /  / whitefly", "insects.cotton.mealybugs": "cotton /  / mealybugs", "insects.webs.mites": "webs /  / mites", "insects.shoots.aphids": "shoots /  / aphids",
    "spots.ring.fungus": "spots / ring / fungus", "spots.pale.sun": "spots / bleached / sun", "spots.splash.splash": "spots / drops / splash", "slow.dim.light": "slow / gloomy / light", "slow.moved.moved": "slow / newplace / moved", "slow.none.rest": "slow / nochanged / rest",
  })
  // broken, or of a version to come: as if nothing had been said
  for (const note of ["", "wet", "yellow.old.ufo"]) expect(read(note), note).toBeUndefined()
  expect(toldOf(answer("trouble", 1, null))).toBeUndefined(); expect(toldOf(answer("watered", 1, "yellow.old.age"))).toBeUndefined()
})

test("a note has room for what the server takes: sixteen words, the cause last", () => {
  const all = Object.values(SIGNS).flat(), long = noteOf(all, ["old", "wetsoil", "firm", "nochanged"], "wet")
  expect(long.split(".")).toHaveLength(16); expect(long).toMatch(/^[a-z]{1,12}(\.[a-z]{1,12}){0,15}$/); expect(toldOf({ id: "x", kind: "trouble", at: 1, note: long })).toMatchObject({ cause: "wet", said: ["wetsoil", "firm", "nochanged"] })
  for (const cause of CAUSES) for (const s of CURES[cause].steps) expect(stepNote(cause, s.do)).toMatch(/^[a-z]{1,12}\.[a-z]{1,12}$/)
  expect(new Set(all).size).toBe(all.length)
})

test("every cause that is a trouble has something to do, in a pot and in the ground", () => {
  // in the air of a room, on its glass or in its pot: outside they are not there
  const inside = ["draught", "air", "splash"], kinds = [ROOM, GROUND, of("Citrus × limon", "tree", "large", "balcony"), of("Solanum tuberosum", "rootveg", "ground"), of("Phalaenopsis", "orchid"), of("Dionaea muscipula", null)]
  for (const cause of CAUSES) for (const tags of kinds) {
    const potted = tags.has("pot"), steps = stepsOf(cause, tags), pots = ["pot", "bigpot", "gnats", "topmould", "rootbugs", "salt"].includes(cause) || (inside.includes(cause) && tags.has("out"))
    if (CURES[cause].fine) { expect(steps, cause).toEqual([]); continue }
    if (!pots || (potted && !inside.includes(cause))) expect(steps.length, `${cause} ${[...tags].join(" ")}`).toBeGreaterThan(0)
    expect(new Set(steps.map((s) => s.do)).size, cause).toBe(steps.length)
  }
  expect(does("wet", GROUND)).toEqual(["nowater", "yellowed"])
})

test("a cure is for that plant, where it stands: what would harm it is not in it", () => {
  const orchid = of("Phalaenopsis", "orchid"), tomato = of("Solanum lycopersicum", "fruitveg", "ground"), potato = of("Solanum tuberosum", "rootveg", "ground"), rose = of("Rosa", "shrub", "ground")
  // no piece of a moth orchid, a fern or a palm grows roots
  expect(does("rot", ROOM)).toEqual(["cutroots", "newsoil", "nowater", "cutting"])
  for (const tags of [orchid, of("Nephrolepis exaltata", "fern"), of("Chamaedorea elegans", "palm")]) expect(does("rot", tags)).toEqual(["cutroots", "newsoil", "nowater"])
  expect(does("rot", rose)).toEqual(["nowater", "drain", "cutting"])
  // the fruit of a potato is poisonous, and its tubers stay in the ground
  expect(does("lateblight", tomato)).toContain("sound"); expect(does("lateblight", tomato)).not.toContain("haulm"); expect(quitOf("lateblight", tomato)).toBe("blight")
  expect(does("lateblight", potato)).toContain("haulm"); expect(does("lateblight", potato)).not.toContain("sound"); expect(quitOf("lateblight", potato)).toBeUndefined(); expect(quitOf("aphids", potato)).toBe("pest")
  // back into the sun goes who wants sun
  expect(does("sun", of("Aspidistra elatior", "tropical"))).toEqual(["shade"]); expect(does("sun", of("Echeveria elegans", "succulent"))).toEqual(["shade", "harden"]); expect(does("sun", rose)).toEqual(["noon"])
  // outside there is no window
  expect(does("light", ROOM)).toEqual(["closer", "dust"]); expect(does("light", rose)).toEqual(["sunnier"]); expect(does("cold", rose)).toEqual(["cover", "cutdead"]); expect(does("cold", ROOM)).toEqual(["warm", "cutdead"])
  for (const tags of [rose, of("Pelargonium zonale", "flowers", "medium", "balcony")]) for (const cause of CAUSES) for (const step of ["closer", "warm", "dust"]) expect(does(cause, tags), cause).not.toContain(step)
  // new soil only for who minds the lime
  expect(does("lime", orchid)).toContain("limefree"); expect(does("lime", ROOM)).not.toContain("limefree")
})

test("a trouble is open until someone says how it went, and there can be two", () => {
  const told = [answer("watered", 30), answer("trouble", 15, "yellow.fall.wetsoil.firm.wet")]
  expect(cases([told[0]!])).toEqual([])
  expect(cases(told)).toMatchObject([{ seen: ["yellow", "fall"], said: ["wetsoil", "firm"], cause: "wet", at: NOON - 15 * DAY, done: {} }])
  const two = [...told, answer("trouble", 10, "webs.mites")]
  expect(cases(two).map((c) => c.cause)).toEqual(["mites", "wet"])
  expect(cases([...two, answer("better", 1, "wet")]).map((c) => c.cause)).toEqual(["mites"])
  // the versions before did not say which: the last one
  expect(cases([...two, answer("better", 1)]).map((c) => c.cause)).toEqual(["wet"])
  expect(cases([...two, answer("same", 1, "mites")]).map((c) => c.cause)).toEqual(["wet"])
  // told by a second phone too, what was done for it stays done; what does not concern an open one changes nothing
  expect(cases([...told, answer("cured", 12, "wet.yellowed"), answer("trouble", 2, "yellow.wet")])).toMatchObject([{ at: NOON - 2 * DAY, done: { yellowed: [{ at: NOON - 12 * DAY }] } }])
  // that nothing is wrong was noted by the versions before: nobody is asked whether it is over
  expect(cases([answer("trouble", 15, "yellow.old.age"), answer("trouble", 14, "slow.none.rest")])).toEqual([])
  expect(cases([...told, answer("better", 1, "mites")])).toHaveLength(1)
  expect(cases([...told, { ...answer("better", 1, "wet"), undone: 1 }])).toHaveLength(1)
})

test("what did not help is not proposed again for that sign, until it got better", () => {
  const same = [answer("trouble", 15, "yellow.fall.wet"), answer("same", 1, "wet")]
  expect(ruled(same.slice(0, 1), ["yellow"])).toEqual([])
  expect(ruled(same, ["yellow"])).toEqual(["wet"]); expect(ruled(same, ["fall", "tips"])).toEqual(["wet"]); expect(ruled(same, ["tips"])).toEqual([])
  const then = [...same, answer("trouble", 0.9, "yellow.fall.light")]
  expect(ruled(then, ["yellow"])).toEqual(["wet"]); expect(ruled([...then, answer("better", 0.5, "light")], ["yellow"])).toEqual([])
})

test("a cure done every week: what comes next, how often it was done, and when to ask", () => {
  const start = answer("trouble", 10.01, "webs.mites"), rinse = (days: number) => answer("cured", days, "mites.rinse")
  const at = (list: Answer[]) => { const [is] = cases(list); return { next: nextOf(is!, ROOM, dayOf), ask: askOn(is!, ROOM, dayOf) - TODAY, done: timesOf(is!, CURES.mites.steps.find((s) => s.do === "rinse")!, dayOf) } }
  // the first time is the same day, and nobody did it yet
  expect(at([start])).toMatchObject({ next: { step: { do: "rinse" }, nth: 1, day: TODAY - 10 }, done: 0, ask: 32 })
  expect(at([start, rinse(10)])).toMatchObject({ next: { step: { do: "rinse" }, nth: 2, day: TODAY - 3 }, done: 1 })
  // two people on the same evening did it once, and a late one moves the next
  expect(at([start, rinse(10), rinse(10), rinse(1)])).toMatchObject({ next: { nth: 3, day: TODAY + 6 }, done: 2 })
  const all = [answer("trouble", 24.01, "webs.mites"), rinse(24), rinse(17), rinse(10), rinse(3)]
  expect(at(all).next).toBeUndefined(); expect(at(all)).toMatchObject({ done: 4, ask: 4 })
  // a step taken back was not done
  expect(at([start, { ...rinse(10), undone: 1 }])).toMatchObject({ done: 0 })
})

test("a step of a later day, and the two weeks after which the app asks", () => {
  const [wet] = cases([answer("trouble", 5, "yellow.wet")])
  expect(nextOf(wet!, ROOM, dayOf)).toMatchObject({ step: { do: "roots" }, day: TODAY + 2, nth: 1 }); expect(nextOf(wet!, GROUND, dayOf)).toBeUndefined()
  expect(askOn(wet!, ROOM, dayOf)).toBe(TODAY + 9)
  const [looked] = cases([answer("trouble", 5, "yellow.wet"), answer("cured", 1, "wet.roots")])
  expect(nextOf(looked!, ROOM, dayOf)).toBeUndefined()
  // a plant needs longer to settle, a cactus to flower
  expect(["moved", "coolrest"].map((c) => askOn(cases([answer("trouble", 0, `slow.${c}`)])[0]!, ROOM, dayOf) - TODAY)).toEqual([21, 42])
})

test("what it was taken for changes when this pot is asked about", () => {
  const water = [answer("watered", 30), answer("watered", 23), answer("watered", 16)], ask = (list: Answer[]) => asksOf(replay(list, plant, place, sunny)).ask!
  const told = [...water, answer("trouble", 15, "yellow.all.wet")]
  expect(ask(told)).toBeGreaterThan(ask(water) * 1.05)
  expect(ask([...told, answer("better", 1, "wet")])).toBe(ask(told)); expect(ask([...told, answer("better", 1)])).toBe(ask(told))
  expect(ask([...told, answer("same", 1, "wet")])).toBe(ask(water)); expect(ask([...told, answer("same", 1)])).toBe(ask(water))
  // "as before" is said of one trouble, and only about that
  expect(ask([...told, answer("trouble", 8, "webs.mites"), answer("same", 1, "mites")])).toBe(ask(told))
  // nor does too little water, said not to be it, take back the too much that is still being treated
  expect(ask([...told, answer("trouble", 8, "limp.drysoil.dry"), answer("same", 1, "dry")])).toBe(ask(told))
  expect(ask([...water, answer("trouble", 15, "limp.dry.dry")])).toBeLessThan(ask(water) * 0.95)
  expect(ask([...water, answer("trouble", 15, "spots.drops.splash")])).toBe(ask(water))
})

test("as long as one trouble is open the plant is unwell, and a hungry one waits for its months", () => {
  const rot = answer("trouble", 12, "stem.rotten.rot"), gnats = answer("trouble", 10, "gnats.gnats"), over = answer("better", 1, "gnats")
  expect(lastOf([rot, gnats, over])).toMatchObject({ trouble: rot.at, better: undefined, first: rot.at })
  expect(lastOf([rot, gnats, over, answer("better", 0.5, "rot")]).better).toBe(NOON - DAY / 2)
  expect(lastOf([answer("trouble", 3, "slow.feed"), answer("watered", 20)])).toMatchObject({ hungry: NOON - 3 * DAY, watered: NOON - 20 * DAY, first: NOON - 20 * DAY })
  // hungry and ill: first it has to get well
  expect(lastOf([rot, answer("trouble", 3, "slow.feed")]).hungry).toBeUndefined()
  const monstera = { ...plant, species: "Monstera deliciosa", type: "tropical" as const }, from = (day: string) => isoDay(feedFrom(monstera, 45.46, d(day)))
  expect([from("2027-01-12"), from("2027-05-12")]).toEqual(["2027-04-01", "2027-05-12"])
})
