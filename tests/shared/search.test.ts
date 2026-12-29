// How a name is looked for among the common plants, in the languages of the app.
import { expect, test } from "vitest"
import type { Species } from "../../shared/common.ts"
import { LANGS } from "../../shared/langs.ts"
import { among, enough, exactly, fold, inNames } from "../../src/search.ts"

const files = import.meta.glob<{ default: Record<Species, string> }>("../../src/names/*.ts", { eager: true })
const names = (lang: string) => files[`../../src/names/${lang}.ts`]!.default
const found = (lang: string, text: string) => among(names(lang), text).map((m) => m.species)

test.each([
  ["it", "mel", ["Melissa officinalis", "Solanum melongena", "Punica granatum"]], ["en", "mint", ["Mentha spicata"]], ["es", "LIMÓN", ["Citrus × limon"]], ["es", "limon", ["Citrus × limon"]],
  ["fr", "olivier", ["Olea europaea"]], ["de", "tomate", ["Solanum lycopersicum"]], ["pl", "mieta", ["Mentha spicata"]], ["pl", "MIĘTA", ["Mentha spicata"]], ["tr", "ISPANAK", ["Spinacia oleracea"]], ["tr", "ıspanak", ["Spinacia oleracea"]],
  ["ru", "роз", ["Salvia rosmarinus"]], ["ja", "ろーずまりー", ["Salvia rosmarinus"]], ["ja", "ﾛｰｽﾞﾏﾘｰ", ["Salvia rosmarinus"]], ["ko", "로즈ㅁ", ["Salvia rosmarinus"]], ["zh-Hans", "薄荷", ["Mentha spicata"]],
])("%s: %s", (lang, text, species) => { expect(found(lang, text)).toEqual(expect.arrayContaining(species)) })

test("each plant is found by each of its names, and by its scientific one", () => {
  for (const lang of LANGS) for (const [species, all] of Object.entries(names(lang))) for (const text of [...all.split("|"), species]) expect(exactly(names(lang), text) ? 1 : 0, `${lang} ${text}`).toBe(1)
  for (const lang of LANGS) for (const [species, all] of Object.entries(names(lang))) expect(exactly(names(lang), all.split("|")[0]!)?.species, `${lang} ${all}`).toBe(species)
})

test("a name that belongs to another plant does not lead to this one", () => {
  // each of these would come with the cold limit, or the word about pets, of the wrong plant
  for (const [lang, text, not] of [["zh-Hans", "茉莉", "Jasminum officinale"], ["zh-Hant", "茉莉", "Jasminum officinale"], ["tr", "mercanköşk", "Origanum vulgare"], ["nl", "kamerpalm", "Zamioculcas zamiifolia"], ["ko", "진달래", "Rhododendron simsii"], ["pt-BR", "saião", "Sempervivum tectorum"], ["es", "rocío", "Delosperma cooperi"], ["it", "erba cristallina", "Delosperma cooperi"]] as const) expect(found(lang, text), `${lang} ${text}`).not.toContain(not)
  expect(exactly(names("fr"), "palmier nain")?.species).toBe("Chamaerops humilis")
  expect(exactly(names("tr"), "mercanköşk")?.species).toBe("Origanum majorana")
})

test.each([
  ["it", "broccoli", "cavolfiore", "cavolo rapa"], ["en", "broccoli", "cauliflower", "kohlrabi"], ["de", "Brokkoli", "Blumenkohl", "Kohlrabi"], ["fr", "brocoli", "chou-fleur", "chou-rave"], ["es", "brócoli", "coliflor", "colirrábano"], ["nl", "broccoli", "bloemkool", "koolrabi"],
  ["pl", "brokuł", "kalafior", "kalarepa"], ["pt-BR", "brócolis", "couve-flor", "couve-rábano"],
  ["ru", "брокколи", "цветная капуста", "кольраби"], ["tr", "brokoli", "karnabahar", "alabaş"], ["uk", "броколі", "цвітна капуста", "кольрабі"], ["ja", "ブロッコリー", "カリフラワー", "コールラビ"], ["ko", "브로콜리", "콜리플라워", "콜라비"], ["zh-Hans", "西兰花", "花椰菜", "苤蓝"], ["zh-Hant", "青花菜", "花椰菜", "結頭菜"],
])("%s: broccoli, cauliflower and kohlrabi are not the cabbage, which bears far more cold", (lang, ...three) => {
  const are = ["italica", "botrytis", "gongylodes"].map((v) => `Brassica oleracea var. ${v}`)
  expect(LANGS).toContain(lang)
  expect(three.map((name) => exactly(names(lang), name)?.species)).toEqual(are)
  expect(found(lang, "Brassica oleracea")).toEqual(["Brassica oleracea", ...are])
})

test("what begins like the text comes first, and a word in the middle counts", () => {
  expect(found("it", "limone")[0]).toBe("Citrus × limon")
  expect(among(names("it"), "sansevi")[0]).toMatchObject({ species: "Dracaena trifasciata", type: "succulent", wild: "" })
  expect(found("en", "tongue")).toContain("Dracaena trifasciata")
  expect(among(names("en"), "a").length).toBe(0)
  expect(among(names("it"), "  ")).toEqual([])
  expect(among(names("it"), "qwerty")).toEqual([])
  expect(exactly(names("it"), "basil")).toBeUndefined()
})

test("the name that is shown is the one that was written", () => {
  const m = among(names("it"), "sansevi")[0]!
  expect(fold(m.name)).toContain("sansevi")
  expect(among(names("it"), "ocimum")[0]).toMatchObject({ species: "Ocimum basilicum", name: "Basilico" })
})

test("in the long list of names the same, with several words in any order", () => {
  const lines = ["Hoya kerrii\tcw\tSweetheart plant|Valentine's hoya", "Hoya bella\tcw\tMiniature wax plant", "Citrus ×limon\tls\tLemon"], list = inNames(lines.join("\n"))
  const names = (text: string) => list.find(text, 8).map((m) => [m.name, m.species])
  expect(names("sweet")).toEqual([["Sweetheart plant", "Hoya kerrii"]])
  expect(names("valentines hoya")).toEqual([])
  expect(names("valentine s")).toEqual([["Valentine's hoya", "Hoya kerrii"]])
  expect(names("plant wax")).toEqual([["Miniature wax plant", "Hoya bella"]])
  expect(names("kerrii")).toEqual([["Sweetheart plant", "Hoya kerrii"]])
  expect(list.find("lemon", 8)).toEqual([{ species: "Citrus × limon", type: "tree", wild: "s", name: "Lemon" }])
  expect(list.nameOf("Citrus × limon")).toBe("Lemon")
  expect(list.nameOf("Hoya")).toBeUndefined()
})

test("short names are whole words in Japanese and Korean too", () => {
  for (const text of ["ウメ", "うめ", "파", "벼", "梅"]) expect(enough(text, 3), text).toBe(true)
  for (const text of ["ウ", "ㅍ", "me", "м", ""]) expect(enough(text, 3), text).toBe(false)
  expect(inNames("Prunus mume\tcw\tウメ").find("うめ", 8).map((m) => m.species)).toEqual(["Prunus mume"])
})

test("a Ukrainian name is found with any apostrophe, and without one", () => {
  for (const text of ["м'ята", "м’ята", "мʼята", "мята", "М`ята"]) expect(found("uk", text), text).toContain("Mentha spicata")
  for (const text of ["тим'ян", "тимʼян", "тимян"]) expect(exactly(names("uk"), text)?.species, text).toBe("Thymus vulgaris")
  // elsewhere it stands between two words
  expect(fold("Valentineʼs")).toBe(fold("Valentine's"))
  expect(fold("fico d'India")).toBe("fico d india")
})
