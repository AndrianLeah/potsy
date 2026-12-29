// Kew's list as the app gets it: the lines of catalogue/species.txt.gz, and how a name is found in them.
import { readFileSync } from "node:fs"
import { gunzipSync } from "node:zlib"
import { describe, expect, test } from "vitest"
import { COMMON } from "../../shared/common.ts"
import { called, familyIn, type Found, type Genus, isSpecies, parse, plain, rankOf, resolve, starting, whole } from "../../shared/species.ts"
import { cut, families, familyOfEach, words } from "../../catalogue/parts.ts"

const text = gunzipSync(readFileSync("catalogue/species.txt.gz")).toString()
const all = parse(text), small = all.map((g) => plain(g.name))
/** The genera a phone would have after fetching the parts for this name. */
const near = (name: string): Genus[] => { const start = plain(name).slice(0, 3); return all.filter((_, i) => small[i]!.startsWith(start)) }
function known(name: string): Found | undefined { const is = resolve(near(name), name); return typeof is === "string" ? known(is) : is }

describe("what each plant is", () => {
  test.each([
    ["Echinopsis oxygona", "succulent"], ["Haworthia cooperi", "succulent"], ["Asplenium scolopendrium", "fern"], ["Cattleya labiata", "orchid"], ["Phoenix canariensis", "palm"],
    ["Cycas circinalis", "palm"], ["Dracaena angolensis", "succulent"], ["Dracaena reflexa", "palm"], ["Hoya kerrii", "climber"], ["Clematis vitalba", "climber"], ["Narcissus poeticus", "bulb"], ["Fritillaria imperialis", "bulb"],
    ["Ficus religiosa", "tropical"], ["Goeppertia zebrina", "tropical"], ["Spathiphyllum cannifolium", "tropical"], ["Epipremnum pinnatum", "climber"], ["Citrus maxima", "tree"], ["Quercus ilex", "tree"], ["Persea americana", "tree"],
    ["Lavandula stoechas", "mediterranean"], ["Thymus serpyllum", "mediterranean"], ["Cistus creticus", "mediterranean"], ["Rosa canina", "shrub"], ["Forsythia suspensa", "shrub"],
    ["Geranium pratense", "flowers"], ["Papaver rhoeas", "flowers"], ["Mentha aquatica", "herb"], ["Cucumis metuliferus", "fruitveg"],
    ["Philodendron xanadu", "tropical"], ["Euphorbia milii", "succulent"], ["Ipomoea batatas", "rootveg"], ["Ipomoea purpurea", "climber"], ["Valerianella locusta", "leafveg"], ["Aphelandra squarrosa", "tropical"], ["Citrus aurantifolia", "tree"],
  ])("%s is %s", (name, type) => { expect(known(name)?.type).toBe(type) })
  test("where it grows, and how wet, light and warm when it was measured", () => {
    expect(known("Hoya kerrii")?.wild).toBe("w")
    expect(known("Echinopsis oxygona")?.wild).toMatch(/^[sx]$/)
    // the marsh marigold stands in water, the houseleek on rocks
    const [marsh, rock] = ["Caltha palustris", "Sempervivum montanum"].map((n) => known(n)!.wild)
    expect(marsh).toMatch(/^[tc]\d{3}$/)
    expect(Number(marsh![1])).toBeGreaterThan(Number(rock![1]) + 2)
  })
})

describe("names", () => {
  test.each([
    ["Sansevieria trifasciata", "Dracaena trifasciata"], ["Rosmarinus officinalis", "Salvia rosmarinus"], ["Calathea makoyana", "Goeppertia makoyana"], ["Saintpaulia ionantha", "Streptocarpus ionanthus"],
    ["Yucca elephantipes", "Yucca gigantea"], ["Coleus blumei", "Coleus scutellarioides"], ["Lycopersicon esculentum", "Solanum lycopersicum"], ["Pisum sativum", "Lathyrus oleraceus"],
    // two plants were called so, and an author nobody remembers had the cherry; the spelling of most books, not of Kew
    ["Prunus dulcis", "Prunus amygdalus"], ["Citrus aurantifolia", "Citrus × aurantiifolia"], ["Aphelandra squarrosa", "Aphelandra squarrosa"],
  ])("%s is now %s", (old, now) => { expect(known(old)?.species).toBe(now) })
  test("however it is written", () => {
    for (const name of ["Citrus × limon", "citrus LIMON", "Citrus x limon", "  Citrus   limon ", "Citrus ×limon", "Citrus limon var. nana"]) expect(known(name)?.species, name).toBe("Citrus × limon")
  })
  test("what is not a plant of the list is not made up", () => {
    for (const name of ["Hoya", "Hoya qwerty", "Nothing here", ""]) expect(known(name), name).toBeUndefined()
  })
  test("from the first letters, also of the second name, the well-known first", () => {
    const names = (text: string, most = 5) => starting(near(text), text, most).map((f) => (typeof f === "string" ? f : f.species))
    expect(names("hoya ke")).toContain("Hoya kerrii")
    expect(names("monstera")[0]).toMatch(/deliciosa|adansonii/)
    expect(names("monst", 3)).toHaveLength(3)
    expect(names("sansevieria trif")).toEqual(["Dracaena trifasciata"])
    expect(names("zzzz")).toEqual([])
  })
})

describe("a plant of which only the genus or the family is known", () => {
  test("what a name stands for", () => {
    for (const [name, rank] of [["Felicia amelloides", "species"], ["Citrus × limon", "species"], ["Hoya", "genus"], ["× Fatshedera", "genus"], ["×Fatshedera lizei", "species"], ["Asteraceae", "family"]] as const) { expect(rankOf(name), name).toBe(rank); expect(isSpecies(name), name).toBe(true) }
  })
  test("a variety is a species too, where people keep it for itself; nothing else follows a species", () => {
    expect(isSpecies("Brassica oleracea var. italica")).toBe(true); expect(rankOf("Brassica oleracea var. italica")).toBe("species"); expect(known("Brassica oleracea var. italica")?.species).toBe("Brassica oleracea")
    for (const no of ["Brassica var. italica", "Brassica oleracea italica", "Brassica oleracea var.", "Brassica oleracea var. Italica", "Brassica oleracea var. italica var. alba", "Brassica oleracea var. <b>"]) expect(isSpecies(no), no).toBe(false)
  })
  test("the family of every plant, by its genus", () => {
    for (const [genus, family] of [["Felicia", "Asteraceae"], ["hoya", "Apocynaceae"], ["Strelitzia", "Strelitziaceae"], ["Monstera", "Araceae"]] as const) expect(familyIn(near(genus), genus), genus).toBe(family)
    expect(all.filter((g) => g.line.split("\t")[2] && rankOf(g.line.split("\t")[4] ?? "") !== "family")).toEqual([])
    // only an old name today: its plants are elsewhere
    expect(familyIn(near("Sansevieria"), "Sansevieria")).toBeUndefined()
  })
  test("its type is said only when nearly all of them have it", () => {
    expect(whole(near("hoya"), "hoya")).toEqual({ species: "Hoya", type: "climber", wild: "" })
    expect(whole(near("Felicia"), "Felicia")?.type).toBe("flowers")
    // some dracaenas are kept like palms, others like succulents
    expect(whole(near("Dracaena"), "Dracaena")).toMatchObject({ species: "Dracaena", type: null })
    expect(whole(near("Sansevieria"), "Sansevieria")).toBeUndefined(); expect(whole(near("qwerty"), "qwerty")).toBeUndefined()
    const kin = new Map(families(text).split("\n").map((l) => l.split("\t") as [string, string]))
    expect(kin.size).toBeGreaterThan(400)
    for (const [family, letter] of [["Cactaceae", "a"], ["Orchidaceae", "f"], ["Asteraceae", "g"], ["Rosaceae", "-"], ["Poaceae", "-"]] as const) expect(kin.get(family), family).toBe(letter)
  })
})

test("the app carries the family of every common plant", () => {
  const kin = familyOfEach(text, Object.keys(COMMON))
  for (const [genus, family] of [["ocimum", "Lamiaceae"], ["solanum", "Solanaceae"], ["monstera", "Araceae"]] as const) expect(kin[genus], genus).toBe(family)
  for (const species of Object.keys(COMMON)) expect(kin[plain(species).split(" ")[0]!], species).toMatch(/aceae$/)
  expect(() => familyOfEach(text, ["Qwerty uiop"])).toThrow("qwerty")
})

test("the names people use say the same of each plant as Kew's list", () => {
  const names = words(gunzipSync(readFileSync("catalogue/names.txt.gz")).toString()), italian = names.get("it")!.split("\n").map(called)
  for (const { names: own, ...is } of italian.slice(0, 200)) { expect(own.length).toBeGreaterThan(0); expect(known(is.species)).toEqual(is) }
  expect(called("Citrus ×limon\tls\tLimone|Lemon")).toEqual({ species: "Citrus × limon", type: "tree", wild: "s", names: ["Limone", "Lemon"] })
})

test("the almond and the lime are found by the names people use", () => {
  const names = words(gunzipSync(readFileSync("catalogue/names.txt.gz")).toString())
  const of = (lang: string, species: string) => names.get(lang)!.split("\n").map(called).find((f) => f.species === species)?.names.join("|") ?? ""
  expect(of("es", "Prunus amygdalus")).toMatch(/almendr/i); expect(of("nl", "Prunus amygdalus")).toMatch(/amandel/i); expect(of("en", "Prunus amygdalus")).toMatch(/almond/i)
  expect(of("es", "Prunus avium")).not.toMatch(/almendr/i); expect(of("nl", "Prunus avium")).not.toMatch(/amandel/i)
  expect(of("en", "Citrus × aurantiifolia")).toMatch(/key lime/i)
})

test("a scientific name with a slip in it is not a name people use, one in their own language is", () => {
  const names = words(gunzipSync(readFileSync("catalogue/names.txt.gz")).toString()), has = (lang: string, name: string) => names.get(lang)!.includes(name)
  for (const [lang, name] of [["de", "Melonenbirne"], ["de", "Pfefferminze"], ["it", "Acero platanoide"]] as const) expect(has(lang, name), name).toBe(true)
  for (const [lang, name] of [["de", "Meliococcus bijugatus"], ["de", "Mellissia begonifolia"], ["de", "Melanoxylon brauna"], ["de", "Mentha x piperita"], ["it", "Ocymum basilicum"]] as const) expect(has(lang, name), name).toBe(false)
})

test("every plant is there once, and a genus stands on one line", () => {
  const names = all.map((g) => plain(g.name))
  expect(new Set(names).size).toBe(names.length)
  expect(names).toEqual([...names].sort())
  let species = 0
  for (const g of all) { const own = g.line.split("\t")[2]!.split(" ").filter(Boolean).map((e) => plain(e.split(":")[0]!)); expect(new Set(own).size, g.name).toBe(own.length); species += own.length }
  expect(species).toBeGreaterThan(365_000)
})

test("the parts the app fetches are in order, small, and lose nothing", () => {
  const parts = cut(text)
  expect(parts.map((p) => p.text).join("\n")).toBe(text.trimEnd())
  for (const p of parts) { expect(p.text.length, p.first).toBeLessThan(200_000); expect(plain(parse(p.text)[0]!.name)).toBe(p.first) }
  expect(parts.length).toBeLessThan(400)
})
