import { type Lang, pickLang } from "../../shared/langs.ts"
import type it from "./it.ts"

/** Italian sets the keys, the compiler checks that every other language has them all. */
export type Words = typeof it

export const lang: Lang = pickLang(navigator.languages)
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
