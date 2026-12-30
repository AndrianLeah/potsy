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
/** The same, but for one in the bin: nothing is taken there until it is back. */
const stuck = () => !binned(open) && left() > 0

/** What would be lost now, in words: plants half added, and what was done in a family in the bin. */
async function losses(): Promise<string> {
  const half = unfinished(), waits = await Promise.all(copies().filter(binned).map((f) => (f === open ? unread || left() > 0 : waitsIn(f, true))))
  return [...(half ? [t.count.unfinished(half)] : []), ...(waits.includes(true) ? [t.families.inBin] : [])].reduce((all, one) => (all ? t.pair(all, one) : one), "")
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
