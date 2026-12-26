import { expect, test } from "vitest"
import { LANGS } from "../../shared/langs.ts"
import type { Words } from "../../src/words/index.ts"

const files = import.meta.glob<{ default: Words }>("../../src/words/*.ts")
const words = (lang: string) => files[`../../src/words/${lang}.ts`]!().then((m) => m.default)
/** Every sentence as [where, text], with names put in. */
function sentences(w: object, at = ""): [string, string][] {
  return Object.entries(w).flatMap(([k, v]) => typeof v === "string" ? [[at + k, v] as [string, string]] : typeof v === "function" ? [[at + k, String((v as (s: string) => string)("Elena"))] as [string, string]] : sentences(v as object, `${at}${k}.`))
}

test("there are the 15 languages", () => { expect(LANGS).toHaveLength(15) })

test.each(LANGS)("%s has every sentence, none empty, none left in another language", async (lang) => {
  const mine = sentences(await words(lang)), italian = new Map(sentences(await words("it"))), english = new Map(sentences(await words("en")))
  expect(mine.map(([k]) => k)).toEqual([...italian.keys()])
  for (const [k, s] of mine) {
    expect(s.trim(), k).toBe(s)
    expect(s, k).not.toBe("")
    if (lang !== "it") expect(s, k).not.toBe(italian.get(k))
    if (lang !== "en" && s.length > 14) expect(s, k).not.toBe(english.get(k))
    if (k === "invited" || k === "hello") expect(s).toContain("Elena")
  }
})
