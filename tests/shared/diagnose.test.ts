import { expect, test } from "vitest"
import { dayNumber as d, isoDay } from "../../shared/day.ts"
import { alone, askOf, causes, isSaid, isThere, type Known, nextQuestion, QUESTIONS, type Said, signsFor, signsOf, type Signs } from "../../shared/diagnose.ts"
import { tagsOf } from "../../shared/tags.ts"
import { replay } from "../../shared/pot.ts"
import { sky } from "../../shared/sky.ts"
import { CURES, type Cause, CAUSES, isSign, noteOf, type Sign, toldOf } from "../../shared/trouble.ts"
import type { Answer, Home, Place, Plant, Weather } from "../../shared/types.ts"

const DAY = 86_400_000, NOON = Date.parse("2027-04-30T10:00:00Z"), ROME = "Europe/Rome"
const answer = (kind: Answer["kind"], days: number, note: string | null = null): Answer => ({ id: `${kind}${days}`, rev: 1, plant: "a", member: "e", kind, at: NOON - days * DAY, undone: 0, note })
const plant = (p: Partial<Plant> = {}): Plant => ({ id: "a", rev: 1, name: "Potos", type: "climber", species: null, wild: null, place: "p", pot: "medium", photo: null, ask: null, still: null, amount: null, ended: null, removed: 0, ...p })
const place = (p: Partial<Place> = {}): Place => ({ id: "p", rev: 1, name: "Soggiorno", kind: "room", faces: null, sun: null, rain: 0, soil: null, position: 1, removed: 0, ...p })
const NONE: Signs = { looks: 0, moist: 0, waters: 0, late: 0 }
const pot = (species: string | null, type: Plant["type"], kind: Place["kind"] = "room", size: Plant["pot"] = "medium", tz = ROME) => ({ name: `${species ?? type ?? "unknown"}, ${kind}, ${tz}`, tags: tagsOf(plant({ species, type, pot: size }), place({ kind }), tz) })
/** One of every kind there is a rule for, in the house and outside. */
const PLANTS = [
  pot("Monstera deliciosa", "tropical"), pot("Goeppertia makoyana", "tropical"), pot("Epipremnum aureum", "climber"), pot("Phalaenopsis", "orchid"), pot("Echeveria elegans", "succulent"), pot("Schlumbergera truncata", "succulent"), pot("Nephrolepis exaltata", "fern"), pot("Chamaedorea elegans", "palm"), pot("Cyclamen persicum", "bulb"), pot(null, null), pot("Monstera deliciosa", "tropical", "balcony", "large"),
  pot("Ocimum basilicum", "herb", "balcony"), pot("Mentha spicata", "herb", "balcony"), pot("Salvia rosmarinus", "mediterranean", "garden", "ground"), pot("Solanum lycopersicum", "fruitveg", "garden", "ground"), pot("Solanum tuberosum", "rootveg", "garden", "ground"), pot("Solanum melongena", "fruitveg", "garden", "bed"), pot("Cucurbita pepo", "fruitveg", "garden", "ground"), pot("Cucumis sativus", "fruitveg", "balcony", "large"), pot("Lactuca sativa", "leafveg", "garden", "ground"), pot("Brassica oleracea", "leafveg", "garden", "ground"), pot("Phaseolus vulgaris", "fruitveg", "garden", "ground"), pot("Fragaria × ananassa", "fruitveg", "balcony"),
  pot("Rosa", "shrub", "garden", "ground"), pot("Rosa", "shrub", "garden", "ground", "America/New_York"), pot("Buxus sempervirens", "shrub", "garden", "ground"), pot("Pelargonium zonale", "flowers", "balcony"), pot("Citrus × limon", "tree", "balcony", "large"), pot("Olea europaea", "tree", "garden", "ground"), pot("Vitis vinifera", "climber", "garden", "ground"),
]
const named = (start: string) => PLANTS.find((p) => p.name.startsWith(start))!.tags
const MONSTERA = named("Monstera"), TOMATO = named("Solanum lyc")
const know = (signs: Partial<Signs> = {}, tags = MONSTERA, not: Cause[] = []): Known => ({ tags, signs: { ...NONE, ...signs }, not })
const split = <T>(words: string) => (words ? words.split(" ") : []) as T[]
const all = (seen: string, said = "", known = know()) => causes(split<Sign>(seen), split<Said>(said), known)
const first = (seen: string, said = "", known = know()) => all(seen, said, known).first
const listed = (seen: string, said = "", known = know()) => { const { first, others, beside } = all(seen, said, known); return [first, ...others, ...beside].map((g) => g?.cause) }
/** Every way through the questions, with what was answered on each. */
function ways(seen: Sign[], known: Known, said: Said[] = []): Said[][] { const q = nextQuestion(seen, said, known); return q ? q.answers.flatMap((a) => ways(seen, known, [...said, a])) : [said] }
const SEASONS: Partial<Signs>[] = [{}, { winter: true }, { winter: false, hot: 33, rainy: 5 }]
const every = (run: (p: (typeof PLANTS)[number], known: Known, sign: Sign) => void) => { for (const p of PLANTS) for (const s of SEASONS) for (const [, signs] of signsFor(p.tags)) for (const sign of signs) run(p, know({ ...s, out: p.tags.has("out") }, p.tags), sign) }

test("the case of the mockup: two signs and the gnats, and two questions", () => {
  const seen = split<Sign>("yellow fall gnats"), known = know({ looks: 5, moist: 4 })
  const soil = nextQuestion(seen, [], known)!
  expect(soil).toMatchObject({ ask: "soil", answers: ["wetsoil", "moistsoil", "drysoil", "nosoil"], nth: 1 })
  const fresh = know(), roots = nextQuestion(seen, ["wetsoil"], fresh)!
  expect(roots).toMatchObject({ ask: "roots", nth: 2 }); expect(roots.answers).toEqual(["firm", "rotten", "circling", "few", "waxy", "noroots"])
  const { first, others, beside } = causes(seen, ["wetsoil", "firm"], known)
  expect(first).toMatchObject({ cause: "wet", seen: ["yellow", "fall", "gnats"], said: ["wetsoil"], clue: "moist" })
  expect(others.length).toBeGreaterThan(0)
  // they came with the wet soil and are not why the leaves are yellow
  expect(beside.map((g) => g.cause)).toEqual(["gnats"])
})

test("every sign of every kind of plant leads to a cause, whatever is answered", () => {
  every((p, known, sign) => { for (const said of ways([sign], known)) expect(causes([sign], said, known).first, `${p.name}: ${sign}, ${said.join(" ")}`).toBeDefined() })
})

test("every cause comes first for some plant", () => {
  const found = new Set<Cause>(["fluor"])
  every((_, known, sign) => { for (const said of ways([sign], known)) found.add(causes([sign], said, known).first!.cause) })
  expect(CAUSES.filter((c) => !found.has(c))).toEqual([])
  // this one waits for a plant that is known to mind it
  expect(first("tips", "nonear moistsoil", know({ fluor: true, lime: false }))).toMatchObject({ cause: "fluor", clue: "fluor" })
})

test("at most three questions, each of which can change the answer, and it says how many there are", () => {
  every((p, known, sign) => {
    const go = (said: Said[], of: number) => {
      const q = nextQuestion([sign], said, known)
      if (!q) return
      const where = `${p.name}: ${sign}, ${said.join(" ")}, ${q.ask}`
      expect(q.nth, where).toBe(said.length + 1); expect(q.nth, where).toBeLessThanOrEqual(3); expect(q.of, where).toBeLessThanOrEqual(of); expect(q.of, where).toBeGreaterThanOrEqual(q.nth)
      expect(new Set(q.answers.map((a) => causes([sign], [...said, a], known).first?.cause)).size, where).toBeGreaterThan(1)
      for (const a of q.answers) { expect(askOf(a)).toBe(q.ask); go([...said, a], q.of) }
    }
    go([], 3)
  })
})

test("many signs at once are no trouble, nor is the order in which they were ticked", () => {
  for (const p of PLANTS) {
    const signs = signsFor(p.tags).flatMap(([, s]) => s), known = know({ out: p.tags.has("out") }, p.tags)
    expect(causes(signs, [], known).first, p.name).toBeDefined()
    expect(ways(signs, known).every((w) => w.length <= 3), p.name).toBe(true)
    const some = signs.slice(0, 5)
    expect(causes([...some].reverse(), [], known).first?.cause, p.name).toBe(causes(some, [], known).first?.cause)
  }
})

test("only what that plant can have", () => {
  const signs = (tags: Set<string>) => signsFor(tags).flatMap(([, s]) => s)
  expect(signs(MONSTERA)).not.toEqual(expect.arrayContaining(["holes"])); expect(signs(MONSTERA).some((s) => ["endrot", "bolts", "slugs", "mines", "streaks"].includes(s))).toBe(false)
  expect(signs(TOMATO)).toEqual(expect.arrayContaining(["endrot", "split", "streaks", "blossoms", "slugs"])); expect(signs(TOMATO)).not.toContain("gnats")
  expect(signs(named("Lactuca"))).toContain("bolts"); expect(signs(named("Echeveria"))).toContain("wrinkled"); expect(signs(named("Echeveria"))).not.toContain("curl")
  expect(signsFor(MONSTERA).map(([part]) => part)).toEqual(["leaves", "stem", "bloom", "insects"])

  const can = (tags: Set<string>) => { const found = new Set<string>(); for (const s of SEASONS) for (const [, signs] of signsFor(tags)) for (const sign of signs) for (const said of ways([sign], know({ ...s, out: tags.has("out") }, tags))) for (const c of listed(sign, said.join(" "), know({ ...s, out: tags.has("out") }, tags))) if (c) found.add(c); return found }
  const house = can(MONSTERA), tomato = can(TOMATO), balcony = can(tagsOf(plant({ species: "Monstera deliciosa" }), place({ kind: "balcony" }), ROME))
  for (const c of ["lateblight", "earlyblight", "blackspot", "japan", "slugs", "boxmoth", "clubroot"]) expect(house, c).not.toContain(c)
  for (const c of ["air", "draught", "splash", "pot", "bigpot", "rootbugs", "gnats", "coolrest", "blackspot"]) expect(tomato, c).not.toContain(c)
  for (const c of ["air", "draught", "splash"]) { expect(house, c).toContain(c); expect(balcony, c).not.toContain(c) }
  // the office to tell is a European one
  const [rome, york] = PLANTS.filter((p) => p.name.startsWith("Rosa")).map((p) => can(p.tags))
  expect(rome).toContain("japan"); expect(york).not.toContain("japan"); expect(york).toContain("beetles")
})

test("what is known of the garden", () => {
  const wet = know({ out: true, rainy: 5 }, TOMATO), dry = know({ out: true, rainy: 0 }, TOMATO)
  expect(first("spots streaks", "watery", wet)).toMatchObject({ cause: "lateblight", clue: "rainy" })
  expect(first("spots", "target old", dry)!.cause).toBe("earlyblight")
  expect(first("fall", "", know({ out: true }, named("Buxus")))!.cause).toMatch(/wet|boxblight/); expect(first("fall streaks", "", know({ out: true }, named("Buxus")))!.cause).toBe("boxblight")
  expect(first("spots", "argent", know({ out: true }, named("Cucurbita")))!.cause).toBe("silver"); expect(first("spots", "powder", know({ out: true }, named("Cucurbita")))!.cause).toBe("mildew")
  expect(first("limp", "moistsoil knobbly", know({ out: true }, named("Brassica")))!.cause).toBe("clubroot")
  expect(first("blossoms", "", know({ out: true, hot: 34 }, TOMATO))).toMatchObject({ cause: "setfail", clue: "hot" })
})

test("what the app knows moves the causes, and says why", () => {
  expect(first("yellow", "old")!.cause).toBe("age")
  expect(first("yellow", "old", know({ waters: 4, late: 3 }))).toMatchObject({ cause: "dry", clue: "late" })
  expect(first("yellow", "all", know({ looks: 5, moist: 4 }))).toMatchObject({ cause: "wet", clue: "moist" })
  expect(first("yellow", "all", know({ cold: 3, out: true }))).toMatchObject({ cause: "cold", clue: "cold" })
  expect(first("yellow", "new", know({ lime: true }, named("Phalaenopsis")))).toMatchObject({ cause: "lime", clue: "hard" })
  // of a plant that bears it nobody blames the fluoride, and it turns no leaf yellow
  expect(listed("tips", "nonear", know({ lime: true }))).not.toContain("fluor"); expect(listed("yellow", "new", know({ fluor: true }))).not.toContain("fluor")
  expect(first("tips", "", know({ faster: true }))).toMatchObject({ cause: "pot", clue: "faster" })
  expect(first("limp", "moistsoil", know({ out: true, hot: 33 }))).toMatchObject({ cause: "heat", clue: "hot" })
  expect(first("limp", "moistsoil", know({ repotted: 9 }))).toMatchObject({ cause: "moved", clue: "repotted" })
  expect(first("slow", "", know({ winter: true }))).toMatchObject({ cause: "rest", clue: "winter" }); expect(listed("slow", "", know({ winter: false }))).not.toContain("rest")
  // what the finger says today is worth more than three weeks of answers
  expect(first("limp", "drysoil", know({ looks: 5, moist: 5 }))!.cause).toBe("dry"); expect(first("limp", "wetsoil", know({ waters: 4, late: 4 }))!.cause).toBe("wet")
  // no hot afternoon in winter
  expect(listed("limp", "moistsoil", know({ winter: true }))).not.toContain("heat"); expect(listed("limp", "moistsoil", know({ winter: false }))).toContain("heat")
  // and no reason is made up
  every((_, known, sign) => { if (!Object.keys(known.signs).some((k) => ["hot", "rainy", "winter"].includes(k))) expect(causes([sign], [], known).first!.clue).toBeUndefined() })
})

test("insects that are all there is come first, and more than one is told", () => {
  expect(all("webs").first!.cause).toBe("mites"); expect(all("gnats")).toMatchObject({ first: { cause: "gnats" }, others: [], beside: [] })
  expect(all("white cotton")).toMatchObject({ first: { cause: expect.stringMatching(/whitefly|mealybugs/) }, beside: [{}] })
  // what the insect does is its doing
  expect(all("sticky bumps")).toMatchObject({ first: { cause: "scale", seen: ["sticky", "bumps"] }, beside: [] })
})

test("a cause that did not help is out, and the next one comes first; with none left nothing is said", () => {
  const known = { looks: 5, moist: 4 }, { first: a, others: [b] } = all("yellow fall", "wetsoil", know(known))
  expect(first("yellow fall", "wetsoil", know(known, MONSTERA, [a!.cause]))!.cause).toBe(b!.cause)
  const not: Cause[] = []
  for (let g = first("spots", "drops"); g; g = first("spots", "drops", know({}, MONSTERA, not))) not.push(g.cause)
  expect(not.length).toBeGreaterThan(2); expect(all("spots", "drops", know({}, MONSTERA, not))).toEqual({ first: undefined, others: [], beside: [] })
  expect(nextQuestion(["spots"], [], know({}, MONSTERA, not))).toBeUndefined()
})

test("no answer is called like a sign, and what was noted reads the same", () => {
  expect(QUESTIONS.length).toBeGreaterThan(10)
  every((_, known, sign) => { for (const said of ways([sign], known)) { expect(said.some(isSign), said.join(" ")).toBe(false); expect(said.every(isSaid)).toBe(true); const { cause } = causes([sign], said, known).first!; expect(toldOf({ id: "x", kind: "trouble", at: 1, note: noteOf([sign], said, cause) })).toEqual({ id: "x", seen: [sign], said, cause, at: 1 }) } })
})

const weather = (w: (day: string) => Partial<Weather> = () => ({})) => sky(Array.from({ length: 120 }, (_, i) => { const id = isoDay(d("2027-01-10") + i); return { id, rev: 1, et0: 3.5, rain: 0, radiation: 13.3, tmin: 12, tmax: 22, ...w(id) } }), HOME)
const HOME = { lat: 45.46, tz: ROME, hardness: 32 } as Home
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
  // and the rain for who stands in that
  const rain = weather((day) => (day >= "2027-04-27" ? { rain: 4 } : {}))
  expect(signs([], plant(), place({ kind: "garden", rain: 1 }), rain).rainy).toBe(4)
  expect(signs([], plant(), place({ kind: "balcony" }), rain)).not.toHaveProperty("rainy"); expect(signs([], plant(), place(), rain)).not.toHaveProperty("rainy")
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

test("that it does not spread is said only of what nothing living brings", () => {
  const said = CAUSES.filter(alone)
  expect(said).toContain("wet"); expect(said).toHaveLength(25)
  // those whose neighbours are to be looked at, or that are kept apart, are never among them; nor is a mould, a rot or an insect
  for (const c of said) expect(CURES[c].steps.map((s) => s.do)).not.toEqual(expect.arrayContaining([expect.stringMatching(/^(neighbours|apart|tools|bin)$/)]))
  for (const c of ["gnats", "greymould", "topmould", "rot", "fusarium", "clubroot", "slugs", "blackspot"] as const) expect(alone(c)).toBe(false)
})

test("hard water is blamed only for a plant that minds it, known or not how hard it is", () => {
  for (const species of ["Epipremnum aureum", "Salvia rosmarinus", "Olea europaea", "Goeppertia"]) for (const signs of [{}, { lime: false }] as Partial<Signs>[]) expect(listed("yellow", "new moistsoil firm", know(signs, named(species))), species).not.toContain("lime")
  // yellow between the veins: on a lemon that is iron or magnesium, and which leaves show it tells them apart
  const lemon = named("Citrus"), which = nextQuestion(["yellow"], [], know({ out: true }, lemon))!
  expect(which.answers).toContain("veins"); expect(listed("yellow", "veins", know({ out: true }, lemon)).slice(0, 2)).toEqual(["lime", "magnesium"])
  expect(first("yellow", "veins", know({ out: true }, named("Rosa")))!.cause).toBe("magnesium")
})

test("what feed would kill is never hungry, and nothing is in the season in which it rests", () => {
  const trap = tagsOf(plant({ species: "Dionaea muscipula", type: null }), place(), ROME)
  for (const [sign, said] of [["faded", ""], ["slow", "lit firm"], ["yellow", "new"]] as const) { expect(all(sign, said, know({}, trap)).first, sign).toBeDefined(); expect(listed(sign, said, know({}, trap)), sign).not.toContain("feed") }
  const much = (signs: Partial<Signs>) => { const { first, others } = all("faded", "", know(signs)); return [first!, ...others].find((g) => g.cause === "feed")?.much ?? 0 }
  expect(much({ winter: true })).toBeLessThan(much({ winter: false }))
})

test("the worst is not what is left when nothing was recognised", () => {
  for (const signs of [{}, { rainy: 5 }]) { const known = know({ out: true, ...signs }, TOMATO); expect(first("fruitspots", "nopatch", known)!.cause).toBe("endrot"); expect(first("spots", "nolook", known)!.cause).not.toBe("lateblight") }
  expect(first("fruitspots", "spreads", know({ out: true }, TOMATO))!.cause).toBe("lateblight")
})

test("an insect that is still there is still what it is; what was only likely is not", () => {
  expect(isThere("mites", ["webs"], [])).toBe(true); expect(isThere("mites", ["spots"], ["crawl"])).toBe(true); expect(isThere("scale", ["bumps", "sticky"], [])).toBe(true); expect(isThere("endrot", ["endrot"], [])).toBe(true)
  expect(isThere("mites", ["spots", "faded"], [])).toBe(false); expect(isThere("wet", ["yellow"], ["wetsoil"])).toBe(false); expect(isThere("scale", ["sticky"], [])).toBe(false); expect(isThere("light", ["lanky"], [])).toBe(false)
})
