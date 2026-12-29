// Which plant is in a photo, by Pl@ntNet. Only this server asks: the key stays here, and they never see a phone, nor who is asking.
import { isSpecies, rankOf } from "../shared/species.ts"
import { type Handler, Refused, signedIn } from "./http.ts"
import { photo, photoForm } from "./photos.ts"

/** How many plants it is asked for, and how many of them the phone hears of: the others only count for their genus and family. */
const ASKED = 10, MOST = 3
interface Guess { species: string; score: number }
interface Name { scientificNameWithoutAuthor?: unknown }
type Result = { score?: unknown; species?: Name & { genus?: Name | null; family?: Name | null } } | null

/** The names that make sense. The common ones are not taken: the phone has them in its own language. */
function guesses(results: Result[], name: (r: Result) => Name | null | undefined): Guess[] {
  return results.flatMap((r) => { const species = name(r)?.scientificNameWithoutAuthor, score = r?.score; return isSpecies(species) && typeof score === "number" ? [{ species, score }] : [] })
}
/** The likeliest genus or family: several of its plants, none of them sure, make it surer. */
function likeliest(all: Guess[], rank: "genus" | "family"): Guess[] {
  const sum = new Map<string, number>()
  for (const { species, score } of all) if (rankOf(species) === rank) sum.set(species, (sum.get(species) ?? 0) + score)
  return [...sum].sort((a, b) => b[1] - a[1]).slice(0, 1).map(([species, score]) => ({ species, score: Math.round(score * 1e4) / 1e4 }))
}
function seen(results: unknown): { guesses: Guess[]; groups: Guess[] } {
  const all = Array.isArray(results) ? (results as Result[]) : []
  return { guesses: guesses(all, (r) => r?.species).slice(0, MOST), groups: [...likeliest(guesses(all, (r) => r?.species?.genus), "genus"), ...likeliest(guesses(all, (r) => r?.species?.family), "family")] }
}

const recognise: Handler = async (c) => {
  signedIn(c)
  const key = c.env.PLANTNET_KEY
  if (!key) throw new Refused(503, "no-names")
  const ask = new FormData()
  ask.append("images", new Blob([await photo((await photoForm(c))?.get("photo"), "full")], { type: "image/jpeg" }), "plant.jpg")
  ask.append("organs", "auto")
  // what went wrong is told without the address, which has the key in it
  const down = (why: unknown) => { console.warn("Pl@ntNet", why); return new Refused(502, "names-down") }
  const r = await fetch(`https://my-api.plantnet.org/v2/identify/all?${new URLSearchParams({ "api-key": key, "nb-results": String(ASKED) }).toString()}`, { method: "POST", body: ask, signal: AbortSignal.timeout(20_000) }).catch(() => { throw down("no answer") })
  if (r.status === 429) throw new Refused(503, "names-limit")
  const said = await r.text().catch(() => "")
  if (r.status === 404 && /species not found/i.test(said)) return Response.json(seen([]))
  if (!r.ok) throw down(r.status)
  try { return Response.json(seen((JSON.parse(said) as { results?: unknown } | null)?.results)) } catch { throw down("not readable") }
}

export const recogniseRoutes: Record<string, Handler> = { "POST /api/recognise": recognise }
