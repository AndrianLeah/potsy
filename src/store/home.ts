// The home as the screens show it: what is there, where, and when it last had water.
import { computed, ref } from "vue"
import { brightest } from "../../shared/light.ts"
import { sky as skyOf } from "../../shared/sky.ts"
import type { Answer, Place, Plant } from "../../shared/types.ts"
import { dates } from "../when.ts"
import { lang, t } from "../words/index.ts"
import { house, seen } from "./house.ts"

/** The town, once the server has told: until then, the season and the phone's own days. */
export const home = computed(() => house.home.get("home"))
export const sky = computed(() => skyOf(house.weather.values(), home.value ?? { lat: null, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }))
export const when = dates(lang, (at) => sky.value.clock.day(at))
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
export const plants = computed(() => [...house.plant.values()].filter((p) => !p.removed && !p.ended).sort((a, b) => byName(a.name, b.name)))
/** Crops that are over, the last one first: out of the lists, but the soil remembers them. */
export const past = computed(() => [...house.plant.values()].filter((p) => !p.removed && p.ended).sort((a, b) => b.ended! - a.ended!))
/** In the bin, the last one first: 1 is not a moment, it is one that is gone. */
export const binned = computed(() => [...house.plant.values()].filter((p) => p.removed > 1).sort((a, b) => b.removed - a.removed))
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
/** Its photos, the latest first: each is an answer with the id of its bytes. */
export const photosOf = (plant: string): Answer[] => (answers.value.get(plant) ?? []).filter((a) => a.kind === "photo")
/** Those of the plant itself. One with a note is of a problem: a leaf from nearby shows neither the plant nor how it grows. */
export const growthOf = (plant: string): Answer[] => photosOf(plant).filter((a) => !a.note)
/** What is drawn on the photo for the rest of the day: half a day, so that a morning is over by the evening. */
export const FRESH = 12 * 3_600_000
/** What was done to the soil, in the words the screens use: one by one or all in one tap, a watering is a watering. */
export interface Check { id: string; member: string; at: number; did: keyof typeof t.did }
const did = ({ kind }: Answer): Check["did"] | undefined => (kind === "all" ? "watered" : kind === "watered" || kind === "moist" || kind === "repotted" ? kind : undefined)
export const checksOf = (plant: string): Check[] => (answers.value.get(plant) ?? []).flatMap((a) => { const what = did(a); return what ? [{ id: a.id, member: a.member, at: a.at, did: what }] : [] })
export type Mark = "watered" | "moist"
export const markOf = (plant: string): Mark | undefined => { const last = checksOf(plant).find((a) => a.did !== "repotted"); return last && now.value - last.at < FRESH ? last.did as Mark : undefined }
/** "watered 4 days ago". */
export function lastWater(plant: string): string { const last = checksOf(plant).find((a) => a.did === "watered"); return last ? t.wateredWhen(when.ago(last.at, now.value)) : t.notYet }

/** "6 plants, full sun". */
export function describe(p: Place): string {
  const n = t.count.plants(plantsIn.value.get(p.id)?.length ?? 0), lat = home.value?.lat ?? null, shine = p.kind === "balcony" ? brightest(p, lat) : undefined, light = shine ? (shine === "full" ? t.fullSun : shine === "part" ? t.partSun : t.shade) : ""
  const more = p.kind === "garden" ? t.inGround : p.kind === "room" && p.faces ? t.windowTo(t.faces[p.faces]) : light
  return more ? t.pair(n, more) : n
}
/** "Plant 3": it only waits for a better name. */
export const unnamed = (name: string): boolean => name === t.plantNo(Number(/\d+/.exec(name)?.[0]))
/** The name itself, or with the first number that nobody has: "Balcony 2". */
export function freeName(name: string, taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()))
  let free = name
  for (let n = 2; used.has(free.toLowerCase()); n++) free = `${name} ${n}`
  return free
}
