// The names from the photos: one at a time, whenever there is a network, also for plants that are in the home by now.
import { ref, watch } from "vue"
import { errorText, t } from "../words/index.ts"
import { adding, is, unasked } from "./adding.ts"
import { type Match, named } from "./catalogue.ts"
import { freeName, plants, unnamed } from "./home.ts"
import { photoOf } from "./photos.ts"
import { api, session } from "./session.ts"
import { change } from "./sync.ts"

/** From here on the first name is taken as good; below this other one it is not worth saying. */
const SURE = 0.2, POSSIBLE = 0.03
interface Seen { guesses: Match[]; sure: boolean }

/** The plants this photo may show, with today's names, the likeliest first. */
export async function lookAt(photo: string): Promise<Seen> {
  const whole = await photoOf(photo, false), form = new FormData()
  if (!whole) throw new Error("photo")
  form.append("photo", whole)
  const { guesses } = await api<{ guesses: { species: string; score: number }[] }>("POST", "recognise", form)
  const all = await Promise.all(guesses.filter((g) => g.score >= POSSIBLE).map(async ({ species, score }) => ({ score, is: await named(species) })))
  // two old names may be the same plant today
  const known = all.flatMap((g) => (g.is ? [{ score: g.score, is: g.is }] : [])), first = known.findIndex((g) => g.score >= SURE)
  return { guesses: known.map((g) => g.is).filter((m, i, list) => list.findIndex((x) => x.species === m.species) === i), sure: first === 0 }
}

/** Whether it is looking now, and why the last time did not work. */
export const looking = ref(false), trouble = ref("")
const next = () => adding.plants.find(unasked) ?? adding.later[0]

/** What was seen goes to its plant, wherever it is now; what a person said stays. */
async function tell(id: string, { guesses, sure }: Seen): Promise<void> {
  const draft = adding.plants.find((p) => p.id === id), [m] = guesses
  if (draft) {
    const free = unasked(draft)
    draft.asked = true; draft.guesses = guesses
    if (free && sure) is(draft, m!)
    return
  }
  const plant = adding.later.some((p) => p.id === id) && plants.value.find((p) => p.id === id)
  if (plant && sure && !plant.species && !plant.type)
    await change({ table: "plant", id, set: { species: m!.species, type: m!.type, wild: m!.wild || null, ...(unnamed(plant.name) && { name: freeName(m!.name, plants.value.map((p) => p.name)) }) } })
  adding.later = adding.later.filter((p) => p.id !== id)
}

export async function recognise(): Promise<void> {
  if (looking.value || !session.me) return
  looking.value = true
  try {
    for (let p = next(); p; p = next()) {
      await tell(p.id, await lookAt(p.photo).catch((e: Error): Seen => {
        // this photo cannot be used, the others can
        if (e.message === "photo" || e.message === "broken") return { guesses: [], sure: false }
        throw e
      }))
    }
    trouble.value = ""
  } catch (e) { trouble.value = (e as Error).message === "offline" ? t.namesLater : errorText(e) } finally { looking.value = false }
}
watch(() => adding.plants.filter(unasked).length, (n, before) => { if (n > before) void recognise() })
