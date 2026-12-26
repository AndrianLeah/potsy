import { type Handler, Refused, signedIn } from "./http.ts"
import { isId } from "./sync.ts"

const LONGEST = { small: 50_000, full: 500_000 }

async function photo(part: unknown, size: keyof typeof LONGEST): Promise<string> {
  if (!(part instanceof Blob) || part.size > LONGEST[size]) throw new Refused(400, "photo")
  const bytes = new Uint8Array(await part.arrayBuffer())
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Refused(400, "photo")
  // As text on the way and as bytes in the table: D1 would turn bytes into a list of numbers, which alone takes longer than the free 10 ms.
  return bytes.toHex()
}

const save: Handler = async (c, id) => {
  const me = signedIn(c)
  if (Number(c.request.headers.get("content-length")) > 600_000) throw new Refused(400, "photo")
  const body = await c.request.formData().catch(() => null), plant = body?.get("plant"), at = Number(body?.get("at") ?? "x")
  if (!body || !isId(id) || !isId(plant) || !Number.isSafeInteger(at)) throw new Refused(400, "broken")
  const [small, full] = await Promise.all([photo(body.get("small"), "small"), photo(body.get("full"), "full")])
  await c.env.PHOTOS.prepare("INSERT INTO photo (id, plant, at, member, small, full) VALUES (?, ?, ?, ?, unhex(?), unhex(?)) ON CONFLICT DO NOTHING").bind(id, plant, at, me.id, small, full).run()
  return Response.json({ ok: true })
}

const show: Handler = async (c, id) => {
  signedIn(c)
  const size = c.url.searchParams.has("small") ? "small" : "full"
  const kept = await c.env.PHOTOS.prepare(`SELECT hex(${size}) AS bytes FROM photo WHERE id = ?`).bind(id).first<{ bytes: string }>()
  if (!kept) throw new Refused(404, "unknown")
  return new Response(Uint8Array.fromHex(kept.bytes), { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff" } })
}

export const photoRoutes: Record<string, Handler> = { "PUT /api/photo/": save, "GET /api/photo/": show }
