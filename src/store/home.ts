// The home as the screens show it: what is there, where, and when it last had water.
import { computed, ref } from "vue"
import type { Answer, Place, Plant } from "../../shared/types.ts"
import { dates } from "../when.ts"
import { lang, t } from "../words/index.ts"
import { house, seen } from "./house.ts"

export const when = dates(lang)
/** The minute the screens speak of, so that "today" becomes "yesterday" also on an app left open. */
export const now = ref(Date.now())
const tick = () => { if (!document.hidden) now.value = Date.now() }
setInterval(tick, 60_000)
document.addEventListener("visibilitychange", tick)

/** Map.groupBy, which iPhones have only since 2024. */
function group<T>(all: Iterable<T>, key: (x: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const x of all) { const k = key(x), list = out.get(k); if (list) list.push(x); else out.set(k, [x]) }
  return out
}
const byName = new Intl.Collator(lang, { numeric: true, sensitivity: "base" }).compare
export const members = computed(() => [...house.member.values()].filter((m) => !m.removed).sort((a, b) => byName(a.name, b.name)))
export const places = computed(() => [...house.place.values()].filter((p) => !p.removed).sort((a, b) => a.position - b.position || byName(a.name, b.name)))
export const plants = computed(() => [...house.plant.values()].filter((p) => !p.removed).sort((a, b) => byName(a.name, b.name)))
/** Where a plant is, or "" when its place is gone or was never chosen. */
export const placeOf = (p: Plant): Place | undefined => { const place = p.place ? house.place.get(p.place) : undefined; return place?.removed ? undefined : place }
export const plantsIn = computed(() => group(plants.value, (p) => placeOf(p)?.id ?? ""))
/** This phone has not yet heard from the server what there is. */
export const unknown = computed(() => seen.rev === 0 && !house.plant.size && !house.place.size)

/** What was answered for each plant, the latest first. */
export const answers = computed(() => {
  const all = group([...house.answer.values()].filter((a) => !a.undone), (a) => a.plant)
  for (const list of all.values()) list.sort((a, b) => b.at - a.at)
  return all
})
/** What is drawn on the photo for the rest of the day: half a day, so that a morning is over by the evening. */
export const FRESH = 12 * 3_600_000
/** The answers people give with a tap. */
export type Tapped = Answer & { kind: keyof typeof t.did }
const tapped = (a: Answer): a is Tapped => a.kind === "watered" || a.kind === "moist"
export const checksOf = (plant: string): Tapped[] => answers.value.get(plant)?.filter(tapped) ?? []
export const markOf = (plant: string): Tapped["kind"] | undefined => { const last = checksOf(plant)[0]; return last && now.value - last.at < FRESH ? last.kind : undefined }
/** "watered 4 days ago". */
export function lastWater(plant: string): string { const last = checksOf(plant).find((a) => a.kind === "watered"); return last ? t.wateredWhen(when.ago(last.at, now.value)) : t.notYet }

/** "6 plants, full sun". */
export function describe(p: Place): string {
  const n = t.count.plants(plantsIn.value.get(p.id)?.length ?? 0), light = p.sun === null ? "" : p.sun >= 6 ? t.fullSun : p.sun >= 3 ? t.partSun : t.shade
  const more = p.kind === "garden" ? t.inGround : p.kind === "room" && p.faces ? t.windowTo(t.faces[p.faces]) : light
  return more ? t.pair(n, more) : n
}
/** The name itself, or with the first number that nobody has: "Balcony 2". */
export function freeName(name: string, taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()))
  let free = name
  for (let n = 2; used.has(free.toLowerCase()); n++) free = `${name} ${n}`
  return free
}
