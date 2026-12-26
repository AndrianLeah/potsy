// The names from the photos: one at a time, whenever there is a network, also for plants that are in the home by now.
import { ref, watch } from "vue"
import { isSpecies } from "../../shared/species.ts"
import { errorText, t } from "../words/index.ts"
import { adding, type Draft, is, unasked } from "./adding.ts"
import { become, type Match, named } from "./catalogue.ts"
import { plants } from "./home.ts"
import { photoOf } from "./photos.ts"
import { api, session } from "./session.ts"
import { change } from "./sync.ts"

/** From here on the first name is taken as good; below this other one it is not worth saying. */
const SURE = 0.2, POSSIBLE = 0.03, HALF_DAY = 43_200_000
interface Seen { guesses: Match[]; sure: boolean }

/** The plants this photo may show, with today's names, the likeliest first. */
export async function lookAt(photo: string): Promise<Seen> {
  const whole = await photoOf(photo, false), form = new FormData()
  if (!whole) throw new Error("photo")
  form.append("photo", whole)
  const { guesses } = await api<{ guesses: { species: string; score: number }[] }>("POST", "recognise", form)
  const all = await Promise.all(guesses.filter((g) => g.score >= POSSIBLE).map(async ({ species, score }) => ({ score, is: (await named(species)) ?? (isSpecies(species) ? { species, type: null, wild: "", name: species } : undefined) })))
  // two old names may be the same plant today
  const known = all.flatMap((g) => (g.is ? [{ score: g.score, is: g.is }] : [])), first = known.findIndex((g) => g.score >= SURE)
  return { guesses: known.map((g) => g.is).filter((m, i, list) => list.findIndex((x) => x.species === m.species) === i), sure: first === 0 }
}

/** Whether it is looking now, and why the last time did not work. */
export const looking = ref(false), trouble = ref("")
/** The next photo to look at. Those of plants that were told what they are, or removed, are not worth sending any more. */
function next(): { id: string; photo: string } | undefined {
  const wait = adding.later.filter(({ id }) => { const p = plants.value.find((p) => p.id === id); return p ? !p.species && !p.type : adding.plants.some((d) => d.id === id) })
  if (wait.length !== adding.later.length) adding.later = wait
  return adding.plants.find((p): p is Draft & { photo: string } => unasked(p) && !wait.some((l) => l.id === p.id)) ?? wait[0]
}

/** What was seen goes to its plant, wherever it is now; what a person said stays. */
async function tell(id: string, { guesses, sure }: Seen): Promise<void> {
  const plant = plants.value.find((p) => p.id === id), draft = adding.plants.find((p) => p.id === id), [m] = guesses
  // being added right now, it is in both: the home is what stays
  if (draft && !plant) {
    const free = unasked(draft)
    draft.asked = true; draft.guesses = guesses
    if (free && sure) is(draft, m!)
  }
  if (plant && sure && !plant.species && !plant.type)
    await change({ table: "plant", id, set: become(m!, plant.name, plants.value.map((p) => p.name)) })
  adding.later = adding.later.filter((p) => p.id !== id)
}

/** `alone` is the app that looks by itself, on opening: after a day without names it leaves it for a while. */
export async function recognise(alone = false): Promise<void> {
  if (looking.value || !session.me || (alone && Date.now() < adding.rest)) return
  looking.value = true
  try {
    for (let p = next(); p; p = next()) {
      await tell(p.id, await lookAt(p.photo).catch((e: Error): Seen => {
        // this photo cannot be used, the others can
        if (e.message === "photo" || e.message === "broken") return { guesses: [], sure: false }
        throw e
      }))
    }
    trouble.value = ""; adding.rest = 0
  } catch (e) {
    if (["no-names", "names-limit"].includes((e as Error).message)) adding.rest = Date.now() + HALF_DAY
    trouble.value = (e as Error).message === "offline" ? t.namesLater : errorText(e)
  } finally { looking.value = false }
}
watch(() => adding.plants.filter(unasked).length, (n, before) => { if (n > before) void recognise() })
