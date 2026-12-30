// Which family this window has open, and the one place that asks the server: always about a family.
import { FIRST, ownName } from "../../shared/families.ts"

const OPEN = "open", COPIES = "copies"
const wanted = new URLSearchParams(location.search).get("family"), asked = wanted && /^[\w-]{1,40}$/.test(wanted) ? wanted : null
/** The one that was open before this opening. */
export const before = sessionStorage.getItem(OPEN) ?? localStorage.getItem(OPEN) ?? FIRST
/** Read once: a window changes family only by loading again, so what is done in it can never go to another one. A second window may have another. */
export const open = asked ?? before
/** What the phone keeps of a family has the family in its name. */
export const mine = (what: string, family = open): string => ownName(what, family)

/** The families that left a copy on this phone. Before there were several, it was the first. */
export const copies = (): string[] => JSON.parse(localStorage.getItem(COPIES) ?? `["${FIRST}"]`) as string[]
const setCopies = (all: string[]) => { localStorage.setItem(COPIES, JSON.stringify(all)) }
export const forgetCopy = (family: string): void => { setCopies(copies().filter((f) => f !== family)) }

function choose(family: string): void { sessionStorage.setItem(OPEN, family); localStorage.setItem(OPEN, family) }
let remembered = false
/** From now on this one opens, and has a copy here. */
export function remember(): void {
  if (remembered) return
  remembered = true; choose(open); setCopies([...new Set([...copies(), open])])
}
// one that a message names and that was never open here has to give something first: until then it would open empty
if (!asked || copies().includes(asked)) remember()
if (wanted !== null) history.replaceState(history.state, "", location.pathname)

/** Opens another one, from the start. It never settles: the page is on its way out. */
export function openFamily(family: string, path = "/"): Promise<never> {
  choose(family)
  location.replace(path)
  return new Promise(() => {})
}

/** Fails with "offline" when nobody answers. */
export function ask(path: string, how: RequestInit = {}, family = open): Promise<Response> {
  return fetch(path, { ...how, headers: { ...(how.headers as Record<string, string> | undefined), "x-home": family } }).catch(() => { throw new Error("offline") })
}
