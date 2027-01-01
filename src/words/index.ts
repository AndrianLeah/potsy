import { shallowRef } from "vue"
import { type Lang, LANGS, pickLang } from "../../shared/langs.ts"
import { device } from "../device.ts"
import type { Words } from "./it.ts"
import type { TroubleWords } from "./trouble/it.ts"

export type { TroubleWords, Words }

const KEPT = "lang"
/** The one chosen for this device; empty: as the device. */
export const chosen = LANGS.find((l) => l === localStorage.getItem(KEPT)) ?? ""
/** A phone's browser is in the language of the phone, but may still ask for pages in another one first: that list is its own, and few people know it is there. On a computer it is where people choose. */
const own = device === "computer" ? [] : [Intl.DateTimeFormat().resolvedOptions().locale]
export const lang: Lang = chosen || pickLang([...own, ...navigator.languages])
/** The app opens again in the other one, right here: every sentence, date and list depends on it. */
export function setLang(to: string): void { if (to) localStorage.setItem(KEPT, to); else localStorage.removeItem(KEPT); location.reload() }
/** The sentences, ready once loadWords() is done: main.ts waits for it before drawing anything. */
export const t = {} as Words

// one small file for each language: a phone runs only its own
const FILES = import.meta.glob<{ default: Words }>(["./*.ts", "!./index.ts"])
export async function loadWords(): Promise<void> {
  document.documentElement.lang = lang
  Object.assign(t, (await FILES[`./${lang}.ts`]!()).default)
}

/** What there is to say about troubles: as long as all the rest together, and for the few days when a plant is unwell. Until loadTrouble() is done there is nothing to show of a trouble. */
export const troubles = shallowRef<TroubleWords>()
const TROUBLES = import.meta.glob<{ default: TroubleWords }>("./trouble/*.ts")
export async function loadTrouble(): Promise<void> { troubles.value ??= (await TROUBLES[`./trouble/${lang}.ts`]!()).default }

export function errorText(e: unknown): string {
  const code = e instanceof Error ? e.message : ""
  if (code === "unsaved") return t.keepOpen
  return code in t.errors ? t.errors[code as keyof Words["errors"]] : t.errors.other
}
