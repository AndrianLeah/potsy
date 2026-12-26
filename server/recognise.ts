// Which plant is in a photo, by Pl@ntNet. Only this server asks: the key stays here, and they never see a phone, nor who is asking.
import { isSpecies } from "../shared/species.ts"
import { type Handler, Refused, signedIn } from "./http.ts"
import { photo, photoForm } from "./photos.ts"

const MOST = 3
interface Guess { species: string; score: number }

/** The names that make sense. The common ones are not taken: the phone has them in its own language. */
function guesses(results: unknown): Guess[] {
  return (Array.isArray(results) ? (results as ({ score?: unknown; species?: { scientificNameWithoutAuthor?: unknown } } | null)[]) : [])
    .flatMap((r) => { const species = r?.species?.scientificNameWithoutAuthor, score = r?.score; return isSpecies(species) && typeof score === "number" ? [{ species, score }] : [] }).slice(0, MOST)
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
  const r = await fetch(`https://my-api.plantnet.org/v2/identify/all?${new URLSearchParams({ "api-key": key, "nb-results": String(MOST) }).toString()}`, { method: "POST", body: ask, signal: AbortSignal.timeout(20_000) }).catch(() => { throw down("no answer") })
  if (r.status === 429) throw new Refused(503, "names-limit")
  const said = await r.text().catch(() => "")
  if (r.status === 404 && /species not found/i.test(said)) return Response.json({ guesses: [] })
  if (!r.ok) throw down(r.status)
  try { return Response.json({ guesses: guesses((JSON.parse(said) as { results?: unknown } | null)?.results) }) } catch { throw down("not readable") }
}

export const recogniseRoutes: Record<string, Handler> = { "POST /api/recognise": recognise }
