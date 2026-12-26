import { expect, test } from "vitest"
import { LANGS } from "../../shared/langs.ts"
import type { Words } from "../../src/words/index.ts"

const files = import.meta.glob<{ default: Words }>("../../src/words/*.ts")
const words = (lang: string) => files[`../../src/words/${lang}.ts`]!().then((m) => m.default)
/** Every sentence as [where, text], with a name or some numbers put in. */
function sentences(w: object, at = ""): [string, string][] {
  return Object.entries(w).flatMap(([k, v]): [string, string][] => {
    if (typeof v === "string") return [[at + k, v]]
    if (typeof v !== "function") return sentences(v as object, `${at}${k}.`)
    if (at === "count." || k === "plantNo") return [1, 2, 5, 21].map((n) => [`${at}${k}(${n})`, String((v as (n: number, m: number) => string)(n, n))])
    return [[at + k, String((v as (a: string, b: string) => string)("Elena", "Bruno"))]]
  })
}
/** Short words and names of plants may well be the same in two languages. */
const free = (k: string, s: string) => s.length <= 14 || k.startsWith("types.") || k === "pair"

test("there are the 15 languages", () => { expect(LANGS).toHaveLength(15) })

test.each(LANGS)("%s has every sentence, none empty, none left in another language", async (lang) => {
  const mine = sentences(await words(lang)), italian = new Map(sentences(await words("it"))), english = new Map(sentences(await words("en")))
  expect(mine.map(([k]) => k)).toEqual([...italian.keys()])
  for (const [k, s] of mine) {
    expect(s.trim(), k).toBe(s)
    expect(s, k).not.toBe("")
    if (lang !== "it" && !free(k, s)) expect(s, k).not.toBe(italian.get(k))
    if (lang !== "en" && !free(k, s)) expect(s, k).not.toBe(english.get(k))
    if (["invited", "removeAsk", "wateredWhen", "pair"].includes(k)) expect(s.toLowerCase()).toContain("elena")
    const n = /\((\d+)\)$/.exec(k)?.[1]
    if (n && n !== "1") expect(s, k).toContain(n)
  }
})
