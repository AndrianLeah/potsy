// What has left from here and may still lie in the phone's copy: sent once more, it would undo what came after. It is noted before the copy hears of it, for an app that is closed in between, and forgotten once the copy has none of it. Every window of a family shares the note.
import { mine, open } from "./open.ts"

const noted = (family: string) => JSON.parse(localStorage.getItem(mine("left", family)) ?? "[]") as string[]
function write(family: string, keys: string[]): void {
  try { if (keys.length) localStorage.setItem(mine("left", family), JSON.stringify(keys)); else localStorage.removeItem(mine("left", family)) } catch { /* no room for this either */ }
}
/** What this window has sent: also where there is no room for a note. */
const here = new Set<string>()

/** Tells of each key whether it has left. */
export function hasLeft(family = open): (key: IDBValidKey) => boolean {
  const all = new Set(noted(family))
  return (key) => all.has(String(key)) || here.has(`${family} ${String(key)}`)
}
export function noteLeft(keys: IDBValidKey[], family = open): void {
  if (!keys.length) return
  for (const key of keys) here.add(`${family} ${String(key)}`)
  write(family, [...new Set([...noted(family), ...keys.map(String)])])
}
/** The copy has none of these any more. */
export function forgetLeft(keys: IDBValidKey[], family = open): void {
  const gone = new Set(keys.map(String))
  if (gone.size) write(family, noted(family).filter((key) => !gone.has(key)))
}
/** The copy holds only these: of anything else there is nothing to know. */
export function onlyLeft(keys: IDBValidKey[]): void {
  const there = new Set(keys.map(String)), all = noted(open), still = all.filter((key) => there.has(key))
  if (still.length < all.length) write(open, still)
}
/** The latest opening of the app that something in the note comes from. */
export const lastLeft = (): number => Math.max(0, ...noted(open).map((key) => parseInt(key)))
