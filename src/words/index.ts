import { type Lang, LANGS, pickLang } from "../../shared/langs.ts"
import type { Words } from "./it.ts"

export type { Words }

const KEPT = "lang"
/** The one chosen for this device; empty: as the device. */
export const chosen = LANGS.find((l) => l === localStorage.getItem(KEPT)) ?? ""
export const lang: Lang = chosen || pickLang(navigator.languages)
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

export function errorText(e: unknown): string {
  const code = e instanceof Error ? e.message : ""
  return code in t.errors ? t.errors[code as keyof Words["errors"]] : t.errors.other
}
