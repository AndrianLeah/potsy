// The plants being added. Written down at every step: a phone may close the app while the camera is open.
import { reactive, ref, watch } from "vue"
import type { Change, Plant } from "../../shared/types.ts"
import { errorText, t } from "../words/index.ts"
import { give, keepPhoto } from "./photos.ts"

export interface Draft { id: string; name: string; type: Plant["type"]; photo: string | null }
interface Adding { plants: Draft[]; /** What was chosen the last time. */ place: string; pot: Plant["pot"] }
const KEPT = "adding", blank = (): Adding => ({ plants: [], place: "", pot: "medium" })
export const adding = reactive<Adding>({ ...blank(), ...(JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Partial<Adding>) })
watch(adding, () => { localStorage.setItem(KEPT, JSON.stringify(adding)) }, { flush: "sync" })
export function forgetAdding(): void { Object.assign(adding, blank()); localStorage.removeItem(KEPT) }

export function draft(name = "", photo: string | null = null): void { adding.plants.push({ id: crypto.randomUUID(), name, type: null, photo }) }
/** What went wrong with the last photos, and how many are still being made small. */
export const photoWrong = ref(""), making = ref(0)
let line = Promise.resolve()
/** One plant for each photo, in the order they were chosen. */
export function addPhotos(files: File[]): Promise<void> {
  photoWrong.value = ""; making.value += files.length
  return (line = line.then(async () => {
    for (const file of files) { await keepPhoto(file).then((id) => { draft("", id) }, (e: unknown) => { photoWrong.value = errorText(e) }); making.value-- }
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
/** The changes that bring them into the home; `watered` is when they last had water, if anyone knows. */
export function finish(taken: string[], watered?: number): Change[] {
  const names = named(taken), out = adding.plants.flatMap((p, i): Change[] => [
    { table: "plant", id: p.id, add: true, set: { name: names[i]!, type: p.type, place: adding.place || null, pot: adding.pot, photo: p.photo } },
    ...(watered === undefined ? [] : [{ table: "answer", id: crypto.randomUUID(), add: true, set: { plant: p.id, kind: "watered", at: watered } } satisfies Change]),
  ])
  give(adding.plants.flatMap((p) => (p.photo ? [{ id: p.photo, plant: p.id }] : [])))
  return out
}
