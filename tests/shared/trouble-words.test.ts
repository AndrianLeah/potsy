import { expect, test } from "vitest"
import { isSkip, QUESTIONS } from "../../shared/diagnose.ts"
import { LANGS } from "../../shared/langs.ts"
import { CAUSES, CURES } from "../../shared/trouble.ts"
import type { TroubleWords } from "../../src/words/index.ts"

const files = import.meta.glob<{ default: TroubleWords }>("../../src/words/trouble/*.ts")
const words = (lang: string) => files[`../../src/words/trouble/${lang}.ts`]!().then((m) => m.default)
/** Every sentence as [where, text]: with a name put in, or with numbers, where it counts. */
function sentences(w: object, at = ""): [string, string][] {
  return Object.entries(w).flatMap(([k, v]): [string, string][] => {
    if (typeof v === "string") return [[at + k, v]]
    if (typeof v !== "function") return sentences(v as object, `${at}${k}.`)
    if (!COUNTS.includes(k)) return [[at + k, String((v as (a: string) => string)("Elena"))]]
    return [1, 2, 5, 21].map((n) => [`${at}${k}(${n})`, String((v as (n: number, m: number) => string)(n, 37))])
  })
}
const COUNTS = ["goOn", "nth", "moist", "late", "rainy", "inWeeks", "weekly", "timesOf", "doneOf"]
/** How to look, where there is nothing to add to the question, and the second line of a step that needs none. */
const mayBeEmpty = (k: string) => /^asks\..+\.1$|^steps\..+\.1$/.test(k)

test("there is a file for each language, and no other", () => { expect(Object.keys(files).map((f) => f.split("/").at(-1)!.slice(0, -3)).sort()).toEqual([...LANGS].sort()) })

test("every question, cause and step of the rules is in the words, and nothing else", async () => {
  const it = await words("it"), steps = new Set(CAUSES.flatMap((c) => CURES[c].steps.map((s) => s.do)))
  expect(Object.keys(it.asks).sort()).toEqual([...QUESTIONS].sort())
  expect(Object.keys(it.causes).sort()).toEqual([...CAUSES].sort())
  expect(Object.keys(it.steps).sort()).toEqual([...steps].sort())
  // those with nothing to cure say why instead
  expect(Object.keys(it.fineWhy).sort()).toEqual(CAUSES.filter((c) => CURES[c].fine).sort())
  for (const c of CAUSES) expect(CURES[c].steps.length > 0, c).toBe(!CURES[c].fine)
  expect(Object.keys(it.says).some(isSkip)).toBe(false)
})

test.each(LANGS)("%s has every sentence about troubles, none empty, none left in another language", async (lang) => {
  const mine = sentences(await words(lang)), italian = new Map(sentences(await words("it"))), english = new Map(sentences(await words("en")))
  expect(mine.map(([k]) => k)).toEqual([...italian.keys()])
  for (const [k, s] of mine) {
    expect(s.trim(), k).toBe(s)
    expect(s === "", k).toBe(mayBeEmpty(k) && italian.get(k) === "")
    // "Foto del problema" is the same in both
    if (lang !== "it" && s.length > 14 && !(lang === "es" && k === "photoOf")) expect(s, k).not.toBe(italian.get(k))
    if (lang !== "en" && s.length > 14) expect(s, k).not.toBe(english.get(k))
    if (["isBetter", "inCure", "nextOn", "maybeElseWhy", "clues.cold", "clues.hot", "clues.repotted", "clues.dim", "clues.bright"].includes(k)) expect(s, k).toContain("Elena")
    const [, what, n] = /^(.+)\((\d+)\)$/.exec(k) ?? []
    if (n && n !== "1") expect(s, k).toContain(n)
    if (["nth", "clues.moist", "clues.late", "timesOf", "doneOf"].includes(what!)) expect(s, k).toContain("37")
  }
})

test.each(LANGS)("%s writes signs and answers as in the middle of a sentence, and questions as questions", async (lang) => {
  const w = await words(lang)
  // German nouns have a large first letter everywhere
  if (lang !== "de") for (const s of [...Object.values(w.signs), ...Object.values(w.says)]) expect(s[0], s).toBe(s[0]!.toLocaleLowerCase(lang))
  for (const s of [...Object.values(w.signs), ...Object.values(w.says)]) expect(s, s).not.toMatch(/[.。]$/)
  for (const [ask] of Object.values(w.asks)) expect(ask).toMatch(/[?？]$/)
  for (const [cause, [name, check]] of Object.entries(w.causes)) { expect(name, cause).not.toMatch(/[.。]$/); expect(check, cause).toMatch(/[.。]$/) }
  for (const [step, [title, more]] of Object.entries(w.steps)) { expect(title, step).not.toMatch(/[.。]$/); expect(more, step).not.toMatch(/[.。]$/) }
})

const DOSE = /\d\s?(ml|мл|g|г|%|cc)(?!\p{L})|azadir|neem-?\s?(oil|öl|olie)|pyreth|piretr|spinosad|imidaclop|abamect|glyphos|bacillus|copper|rame(?!\p{L})|cuivre|kupfer|cobre|медь|мідь|農薬|농약|农药|農藥/iu
test.each(LANGS)("%s names no product and no dose", async (lang) => {
  for (const [k, s] of sentences(await words(lang))) expect(s, k).not.toMatch(DOSE)
})
