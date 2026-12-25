import { expect, test } from "vitest"
import { pickLang } from "../../shared/langs.ts"

test.each([
  [["it-IT", "en-US"], "it"],
  [["IT"], "it"],
  [["sv-SE", "it-CH", "en"], "it"],
  [["en-GB", "it"], "en"],
  [["sv-SE", "ar"], "en"],
  [["fr-CA"], "fr"],
  [["pt-PT"], "pt-BR"],
  [["pt"], "pt-BR"],
  [["zh-CN"], "zh-Hans"],
  [["zh"], "zh-Hans"],
  [["zh-Hans-HK"], "zh-Hans"],
  [["zh-TW"], "zh-Hant"],
  [["zh-HK"], "zh-Hant"],
  [["zh-Hant-TW"], "zh-Hant"],
  [["uk-UA"], "uk"],
  [["ita", ""], "en"],
  [[], "en"],
])("%j is read in %s", (wanted, lang) => { expect(pickLang(wanted)).toBe(lang) })
