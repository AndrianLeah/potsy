import type { Lang } from "./langs.ts"

/** The daily message: its title, and a line with the time the person chose. */
export const REMINDER: Record<Lang, [title: string, body: string]> = {
  it: ["Un'occhiata alle piante?", "L'ora che hai scelto: {}"],
  en: ["A look at the plants?", "The time you chose: {}"],
  es: ["¿Un vistazo a las plantas?", "La hora que elegiste: {}"],
  "pt-BR": ["Uma olhada nas plantas?", "O horário que você escolheu: {}"],
  fr: ["Un coup d'œil aux plantes ?", "L'heure que tu as choisie : {}"],
  de: ["Ein Blick auf die Pflanzen?", "Deine gewählte Uhrzeit: {}"],
  nl: ["Even naar de planten kijken?", "De tijd die je koos: {}"],
  pl: ["Rzucisz okiem na rośliny?", "Wybrana przez ciebie godzina: {}"],
  tr: ["Bitkilere bir göz atalım mı?", "Seçtiğin saat: {}"],
  ru: ["Взглянешь на растения?", "Выбранное тобой время: {}"],
  uk: ["Глянеш на рослини?", "Обраний тобою час: {}"],
  ja: ["植物の様子を見てみませんか？", "あなたが選んだ時刻：{}"],
  ko: ["식물을 살펴볼까요?", "선택한 시간: {}"],
  "zh-Hans": ["去看看植物吧？", "你选择的时间：{}"],
  "zh-Hant": ["去看看植物吧？", "你選擇的時間：{}"],
}
