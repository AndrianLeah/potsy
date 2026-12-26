/** The app's languages; sentences are written in the first. Another one is a line here and a file in src/words. */
export const LANGS = ["it", "en", "es", "pt-BR", "fr", "de", "nl", "pl", "tr", "ru", "uk", "ja", "ko", "zh-Hans", "zh-Hant"] as const
export type Lang = (typeof LANGS)[number]

/** The first of these the app speaks, else English. Any Portuguese is pt-BR; Taiwan, Hong Kong and Macao read zh-Hant. */
export function pickLang(wanted: readonly string[]): Lang {
  for (const w of wanted) {
    const [base, ...rest] = w.toLowerCase().split("-")
    const tag = base === "zh" ? (!rest.includes("hans") && rest.some((r) => ["hant", "tw", "hk", "mo"].includes(r)) ? "zh-Hant" : "zh-Hans") : base === "pt" ? "pt-BR" : base
    const found = LANGS.find((l) => l === tag)
    if (found) return found
  }
  return "en"
}
