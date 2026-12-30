// Signing out: first everything leaves this phone, and what cannot leave is said before it is lost.
import { t } from "../words/index.ts"
import { unfinished } from "./adding.ts"
import { dropOthers, waitsIn } from "./copies.ts"
import { gather, unread, waiting } from "./house.ts"
import { copies, open } from "./open.ts"
import { toSend } from "./photos.ts"
import { leave, session } from "./session.ts"
import { empty, exchange, online, visit } from "./sync.ts"

const binned = (family: string) => session.binned.includes(family)
/** How much of what was done in the open family is still only here. */
const left = () => waiting.length + toSend().length
/** Photos of plants that nobody else has, on a phone that cannot read those plants: they never leave. */
const lonely = () => (unread && !binned(open) ? toSend().length : 0)
/** What could still leave, so one does not sign out yet: nothing does for a family in the bin, or one they are not in any more. */
const stuck = () => session.families.some((f) => f.id === open && !f.removed) && left() > lonely()

/** What would be lost now, in words: plants half added, photos, and what was done in a family in the bin. */
async function losses(): Promise<string> {
  const half = unfinished(), photos = lonely(), waits = await Promise.all(copies().filter(binned).map((f) => (f === open ? unread || left() > 0 : waitsIn(f, true))))
  return [...(half ? [t.count.unfinished(half)] : []), ...(photos ? [t.growth.count(photos)] : []), ...(waits.includes(true) ? [t.families.inBin] : [])].reduce((all, one) => (all ? t.pair(all, one) : one), "")
}

/** Leaves nothing on this phone. While something would be lost it only gives that back, in words: `known` is what the person was told before, and accepts. */
export async function signOut(known = ""): Promise<string> {
  await gather()
  await exchange()
  // one was already running, without the last thing done
  if (stuck()) await exchange()
  if (!(await visit(true)) || stuck()) throw new Error(online.value ? "other" : "offline")
  const lost = await losses()
  if (lost && lost !== known) return lost
  await leave()
  await dropOthers()
  await empty()
  return ""
}
