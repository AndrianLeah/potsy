// The picture of a person: a photo of theirs, a drawing of the app, or none. One for all their families, and only for whoever is in one with them.
import { isDrawing } from "../shared/drawings.ts"
import { COUNT, REV } from "./count.ts"
import { alive, every } from "./families.ts"
import { account, type Handler, read, Refused, signedIn } from "./http.ts"
import { photo, photoForm } from "./photos.ts"
import { isId } from "./sync.ts"

/** `person.picture` says which it is, and the rest follows from it: a photo that is nobody's picture any more goes. One that may be in the copy goes from there too, and from its older versions. */
function settle(DB: D1Database): D1PreparedStatement[] {
  const over = "FROM portrait WHERE id IS NOT (SELECT picture FROM person WHERE person.id = portrait.person)"
  return [DB.prepare(`INSERT OR REPLACE INTO owed (file, rev) SELECT value, ${REV} FROM json_each('["all", "history"]') WHERE EXISTS (SELECT 1 ${over} AND copied <> 0)`), DB.prepare(`DELETE ${over}`)]
}
/** After someone's picture is written, in the same step: every family of theirs hears of it. */
const changed = (DB: D1Database, person: string): D1PreparedStatement[] => [...settle(DB), DB.prepare(`UPDATE member SET rev = ${REV} WHERE id = ? AND removed = 0 ${every("a person has one picture in all of theirs")}`).bind(person)]
/** After someone goes out of a family, in the same step: whoever is in none any more is seen by nobody. */
export const unseen = (DB: D1Database): D1PreparedStatement[] => [DB.prepare(`UPDATE person SET picture = NULL WHERE picture IS NOT NULL AND NOT ${alive("person.id")}`), ...settle(DB)]

const choose: Handler = async (c) => {
  const { id } = account(c), { picture } = await read(c), { DB } = c.env
  if (picture !== null && !isDrawing(picture)) throw new Refused(400, "picture")
  await DB.batch([DB.prepare(COUNT), DB.prepare("UPDATE person SET picture = ? WHERE id = ?").bind(picture, id), ...changed(DB, id)])
  return Response.json({ ok: true })
}

/** Its id comes from the phone, so that one sent again, since the network took the answer away, is there once. */
const save: Handler = async (c, one) => {
  const { id } = account(c), form = await photoForm(c), { DB } = c.env
  if (!form || !isId(one)) throw new Refused(400, "broken")
  const bytes = await photo(form.get("photo"), "portrait")
  const [, , mine] = await DB.batch([
    DB.prepare(COUNT),
    // as text on the way, like the photos of the plants: see photos.ts
    DB.prepare("INSERT INTO portrait (id, person, bytes) VALUES (?, ?, unhex(?)) ON CONFLICT DO NOTHING").bind(one, id, bytes.toHex()),
    DB.prepare("UPDATE person SET picture = ?1 WHERE id = ?2 AND EXISTS (SELECT 1 FROM portrait WHERE id = ?1 AND person = ?2)").bind(one, id),
    ...changed(DB, id),
  ])
  if (!mine?.meta.changes) throw new Refused(400, "broken")
  return Response.json({ ok: true })
}

const show: Handler = async (c, one) => {
  const { home } = signedIn(c)
  const kept = await c.env.DB.prepare("SELECT hex(p.bytes) AS bytes FROM portrait p JOIN member m ON m.home = ? AND m.id = p.person AND m.removed = 0 WHERE p.id = ?").bind(home, one).first<{ bytes: string }>()
  if (!kept) throw new Refused(404, "unknown")
  return new Response(Uint8Array.fromHex(kept.bytes), { headers: { "content-type": "image/jpeg", "x-content-type-options": "nosniff" } })
}

export const pictureRoutes: Record<string, Handler> = { "PUT /api/picture": choose, "PUT /api/portrait/": save, "GET /api/portrait/": show }
