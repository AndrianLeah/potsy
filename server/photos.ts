import { COUNT, REV } from "./count.ts"
import type { Env } from "./env.ts"
import { type Call, type Handler, Refused, signedIn } from "./http.ts"
import { GONE, isId, isNote } from "./sync.ts"

/** The last one is of a person: it goes back in from a copy with one statement. */
const LONGEST = { small: 50_000, full: 300_000, portrait: 40_000 }

/** A form with photos, which is not read when it is too long. */
export async function photoForm(c: Call): Promise<FormData | null> {
  if (Number(c.request.headers.get("content-length")) > 400_000) throw new Refused(400, "photo")
  return c.request.formData().catch(() => null)
}
export async function photo(part: unknown, size: keyof typeof LONGEST): Promise<Uint8Array<ArrayBuffer>> {
  if (!(part instanceof Blob) || part.size > LONGEST[size]) throw new Refused(400, "photo")
  const bytes = new Uint8Array(await part.arrayBuffer())
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Refused(400, "photo")
  return bytes
}

/** A photo is one of the answers of its plant too. Those that are missing there are added; when none is, no phone hears of anything. */
export async function listed(env: Env, photos: { id: string; home: string; plant: string; at: number; member: string; note?: string | null }[]): Promise<void> {
  const missing = `FROM json_each(?) AS j WHERE NOT EXISTS (SELECT 1 FROM answer WHERE home = j.value ->> 'home' AND id = j.value ->> 'id') AND EXISTS (SELECT 1 FROM plant WHERE home = j.value ->> 'home' AND id = j.value ->> 'plant' AND NOT (${GONE}))`, all = JSON.stringify(photos)
  await env.DB.batch([
    env.DB.prepare(`${COUNT} WHERE EXISTS (SELECT 1 ${missing})`).bind(all),
    env.DB.prepare(`INSERT INTO answer (id, home, rev, plant, member, kind, at, note) SELECT j.value ->> 'id', j.value ->> 'home', ${REV}, j.value ->> 'plant', j.value ->> 'member', 'photo', j.value ->> 'at', j.value ->> 'note' ${missing} ON CONFLICT DO NOTHING`).bind(all),
  ])
}

const save: Handler = async (c, id) => {
  const me = signedIn(c)
  const body = await photoForm(c), plant = body?.get("plant"), at = Number(body?.get("at") ?? "x"), note = body?.get("note") ?? null
  if (!body || !isId(id) || !isId(plant) || !Number.isSafeInteger(at) || (note !== null && !isNote(note))) throw new Refused(400, "broken")
  const [small, full] = await Promise.all([photo(body.get("small"), "small"), photo(body.get("full"), "full")])
  if (!(await c.env.DB.prepare("SELECT 1 FROM plant WHERE home = ? AND id = ?").bind(me.home, plant).first())) throw new Refused(404, "unknown")
  // As text on the way and as bytes in the table: D1 would turn bytes into a list of numbers, which alone takes longer than the free 10 ms.
  await c.env.PHOTOS.prepare("INSERT INTO photo (id, home, plant, at, member, small, full, listed) VALUES (?, ?, ?, ?, ?, unhex(?), unhex(?), 1) ON CONFLICT DO NOTHING").bind(id, me.home, plant, at, me.id, small.toHex(), full.toHex()).run()
  // the phone says it itself, but one of before does not
  await listed(c.env, [{ id, home: me.home, plant, at: Math.min(at, Date.now()), member: me.id, note: note as string | null }])
  return Response.json({ ok: true })
}

const show: Handler = async (c, id) => {
  const me = signedIn(c)
  const size = c.url.searchParams.has("small") ? "small" : "full"
  const kept = await c.env.PHOTOS.prepare(`SELECT hex(${size}) AS bytes FROM photo WHERE home = ? AND id = ?`).bind(me.home, id).first<{ bytes: string }>()
  if (!kept) throw new Refused(404, "unknown")
  return new Response(Uint8Array.fromHex(kept.bytes), { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff" } })
}

export const photoRoutes: Record<string, Handler> = { "PUT /api/photo/": save, "GET /api/photo/": show }
