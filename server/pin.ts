import { signIn, takeTry } from "./auth.ts"
import { holders } from "./doors.ts"
import { alive, everywhere } from "./families.ts"
import { account, adult, type Handler, read, Refused } from "./http.ts"
import { hash, MINUTE, newPin } from "./token.ts"

/** Whether whoever is on the device `s` may make one for the person ?1: it is themselves; or someone in the family ?2, and in none where they are not an adult: so it opens nothing that this device does not open already. */
const IN = "EXISTS (SELECT 1 FROM member WHERE home = ?2 AND id = ?1 AND removed = 0)", MAY = `(s.person = ?1 OR (${IN} AND ${everywhere("?1", "s.person")}))`

const createPin: Handler = async (c) => {
  const me = account(c), body = await read(c), person = body.member === undefined ? me.id : String(body.member), home = person === me.id ? "" : adult(c).home, { DB } = c.env
  const now = Date.now(), expires = now + 15 * MINUTE
  // Someone else may hold the same six digits: theirs are only taken over once they are spent.
  for (let i = 0; i < 5; i++) {
    const pin = newPin(), key = await hash(pin)
    // whether it may be is asked in the step that makes it: until then someone can enter a family, or this device be signed out
    const [, made, , asked] = await DB.batch<{ known: number; may: number }>([
      DB.prepare("DELETE FROM pin WHERE used IS NOT NULL OR expires <= ?").bind(now - 60 * MINUTE),
      DB.prepare(`INSERT INTO pin (hash, person, created, expires, "by") SELECT ?3, ?1, ?4, ?5, ${holders("?1")} FROM session s WHERE s.hash = ?6 AND ${MAY} ON CONFLICT DO NOTHING`).bind(person, home, key, now, expires, me.session),
      DB.prepare("DELETE FROM pin WHERE person = ?1 AND hash <> ?2 AND EXISTS (SELECT 1 FROM pin WHERE hash = ?2 AND person = ?1)").bind(person, key),
      DB.prepare(`SELECT ${IN} AS known, ${MAY} AS may FROM session s WHERE s.hash = ?3`).bind(person, home, me.session),
    ])
    if (made?.meta.changes) return Response.json({ pin, expires })
    const is = asked?.results[0]
    if (!is) throw new Refused(401, "signed-out")
    if (!is.may) throw is.known ? new Refused(403, "other-family") : new Refused(404, "unknown-person")
  }
  throw new Refused(503, "try-again")
}

const OPENS = `hash = ? AND used IS NULL AND expires > ? AND ${alive("pin.person")}`

const usePin: Handler = async (c) => {
  const body = await read(c), giveBack = await takeTry(c.env), { DB } = c.env
  const key = await hash(String(body.pin ?? "").replaceAll(/\s/g, "")), now = Date.now()
  // Spent and in, in one step: of two at once only one gets in, and whoever closes doors finds either the PIN or the session.
  const device = await signIn(DB, body.device, "pin", OPENS, key, now)
  const [entered] = await DB.batch<{ person: string }>([device.open, DB.prepare(`UPDATE pin SET used = ? WHERE ${OPENS}`).bind(now, key, now)]), who = entered?.results[0]
  if (!who) {
    const spent = await DB.prepare("SELECT used FROM pin WHERE hash = ?").bind(key).first<{ used: number | null }>()
    throw spent ? new Refused(410, spent.used ? "pin-used" : "pin-expired") : new Refused(403, "pin-wrong")
  }
  await giveBack()
  return Response.json({ id: who.person }, { headers: { "set-cookie": device.cookie } })
}

export const pinRoutes: Record<string, Handler> = { "POST /api/pin": createPin, "POST /api/pin/use": usePin }
