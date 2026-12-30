// The plants being added. Written down at every step: a phone may close the app while the camera is open.
import { reactive, ref, watch } from "vue"
import type { Change, Plant } from "../../shared/types.ts"
import { errorText, t } from "../words/index.ts"
import { become, exactly, type Match } from "./catalogue.ts"
import { freeName, plants } from "./home.ts"
import { copies, mine } from "./open.ts"
import { give, keepPhoto } from "./photos.ts"

export interface Draft extends Pick<Plant, "id" | "name" | "type" | "species" | "wild" | "photo"> { 
  /** The name the app gave it, until a person writes another. */
  given: string
  /** What it is was only read in the name someone wrote: whoever looks at the plant knows better. */
  hint?: boolean
  /** Its photo was looked at, and these are the plants it may be. */
  asked: boolean
  guesses: Match[]
}
interface Adding { plants: Draft[]; /** Added to the home before their photo was looked at. */ later: { id: string; photo: string; /** What its name hinted at. */ hint?: string | null }[]; /** Until then an opening of the app does not look at photos by itself: nobody could tell the names. */ rest: number; /** What was chosen the last time. */ place: string; pot: Plant["pot"] }
const KEPT = mine("adding"), blank = (): Adding => ({ plants: [], later: [], rest: 0, place: "", pot: "medium" })
export const adding = reactive<Adding>({ ...blank(), ...(JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Partial<Adding>) })
watch(adding, () => { localStorage.setItem(KEPT, JSON.stringify(adding)) }, { flush: "sync" })
/** How many are half added on this phone, in any family. */
export const unfinished = (): number => copies().reduce((n, family) => n + ((JSON.parse(localStorage.getItem(mine("adding", family)) ?? "{}") as Partial<Adding>).plants?.length ?? 0), 0)
export function forgetAdding(): void { Object.assign(adding, blank()); localStorage.removeItem(KEPT) }

export function draft(more: Partial<Draft> = {}): Draft {
  adding.plants.push({ id: crypto.randomUUID(), name: "", type: null, species: null, wild: null, photo: null, given: "", asked: false, guesses: [], ...more })
  return adding.plants.at(-1)!
}
/** This plant is that one. It takes its name too, if nobody gave it another. */
export function is(p: Draft, m: Match): void {
  if (!p.name.trim() || p.name === p.given) p.name = p.given = freeName(m.name, [...plants.value, ...adding.plants.filter((x) => x !== p)].map((x) => x.name))
  Object.assign(p, become(m), { hint: false })
}
/** Only the type is known: what the app believed before was wrong. */
export function onlyType(p: Draft, type: Plant["type"]): void {
  if (p.name === p.given) p.name = p.given = ""
  Object.assign(p, { species: null, wild: null, type, hint: false })
}
/** A name is what the family calls the plant, and says nothing against what a photo or a person said it is. Only while nobody said it, the name of a common plant is a hint. */
export function typed(p: Draft): void {
  const m = p.hint || (!p.species && !p.type) ? exactly(p.name) : undefined
  if (m) Object.assign(p, become(m), { hint: true })
}
/** What went wrong with the last photos, and how many are still being made small. */
export const photoWrong = ref(""), making = ref(0)
let line = Promise.resolve()
/** One plant for each photo, in the order they were chosen. */
export function addPhotos(files: File[]): Promise<void> {
  photoWrong.value = ""; making.value += files.length
  return (line = line.then(async () => {
    for (const file of files) { await keepPhoto(file).then((id) => { draft({ photo: id }) }, (e: unknown) => { photoWrong.value = errorText(e) }); making.value-- }
  }))
}
/** Settles when no photo is being made any more. */
export async function allMade(): Promise<void> { while (making.value) await line }

/** The names, with a number for those left blank. */
export function named(taken: string[]): string[] {
  const used = new Set([...taken, ...adding.plants.map((p) => p.name)].map((n) => n.trim().toLowerCase()))
  return adding.plants.map(({ name }) => {
    if (name.trim()) return name.trim()
    let n = 1
    while (used.has(t.plantNo(n).toLowerCase())) n++
    used.add(t.plantNo(n).toLowerCase())
    return t.plantNo(n)
  })
}
/** Nobody said yet what it is, and its photo may tell. */
export const unasked = (p: Draft): p is Draft & { photo: string } => p.photo !== null && !p.asked && (p.hint || (!p.species && !p.type))
/** They are in the home now. */
export function added(): void { adding.plants = [] }
/** The changes that bring them into the home; `watered` is when they last had water, if anyone knows. */
export function finish(taken: string[], watered?: number): Change[] {
  const names = named(taken), out = adding.plants.flatMap((p, i): Change[] => [
    { table: "plant", id: p.id, add: true, set: { name: names[i]!, type: p.type, species: p.species, wild: p.wild, place: adding.place || null, pot: adding.pot, photo: p.photo } },
    ...(watered === undefined ? [] : [{ table: "answer", id: crypto.randomUUID(), add: true, set: { plant: p.id, kind: "watered", at: watered } } satisfies Change]),
  ])
  out.push(...give(adding.plants.flatMap((p) => (p.photo ? [{ id: p.photo, plant: p.id }] : []))))
  // from here on what their photos say goes to the home, also while these changes are still being written
  adding.later = [...adding.later.filter((l) => !adding.plants.some((p) => p.id === l.id)), ...adding.plants.filter(unasked).map(({ id, photo, species }) => ({ id, photo, hint: species }))]
  return out
}
