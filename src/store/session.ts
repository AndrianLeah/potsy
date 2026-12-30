import { reactive } from "vue"
import { FIRST } from "../../shared/families.ts"
import type { Account } from "../../shared/types.ts"
import { deviceName } from "../device.ts"
import { lang } from "../words/index.ts"
import { ask, open } from "./open.ts"
import { turnOff } from "./push.ts"

export interface Me { id: string; name: string; role: "adult" | "young" }
export type Families = Account["families"]
/** As the server says it; an app of before kept only the role in the first family. */
type Kept = Pick<Account, "id" | "name"> & Partial<Account>

const KEPT = "me"
const familiesOf = (a: Kept | null): Families => a?.families ?? (a?.role ? [{ id: FIRST, name: null, role: a.role, removed: 0 }] : [])
/** Those in the bin, from which they may come back: an adult has them in the list, a young person only knows their ids, and an app of before kept none of these. */
const binnedOf = (a: Kept | null): string[] => [...familiesOf(a).filter((f) => f.removed).map((f) => f.id), ...(a?.closed ?? [])]
/** Who that is in the open family. In one this phone has not heard of yet, someone who may do little. */
const meIn = (a: Kept | null): Me | null => a && { id: a.id, name: a.name, role: familiesOf(a).find((f) => f.id === open)?.role ?? "young" }
const kept = JSON.parse(localStorage.getItem(KEPT) ?? "null") as Kept | null

/**
 * Whoever is signed in, remembered so that the app opens without a network, and their families, with the ids of all those in the bin apart. `home` is false only when no home exists yet.
 * `other`: the server says that the open family is not one of theirs, and which one is: see sync.ts. `binned`: the open one is in the bin.
 */
export const session = reactive<{ me: Me | null; families: Families; binned: string[]; home: boolean; other: { family: string; path: string; binned: boolean } | null }>({ me: meIn(kept), families: familiesOf(kept), binned: binnedOf(kept), home: true, other: null })

/** Where to go on in another family: an invitation is for the person, whichever is open. */
const onward = () => (location.pathname.startsWith("/i/") ? location.pathname : "/")

/** With another family to open, whoever called waits: the page is on its way out. */
async function keep(a: Kept | null, path = onward()): Promise<void> {
  if (a) localStorage.setItem(KEPT, JSON.stringify(a))
  else localStorage.removeItem(KEPT)
  if (a?.home && a.home !== open) { session.other = { family: a.home, path, binned: binnedOf(a).includes(open) }; await new Promise(() => {}) }
  session.families = familiesOf(a); session.binned = binnedOf(a); session.me = meIn(a)
}

/** One more of theirs, before the server's list says it: the network may go right now, and then only what is in the list opens. */
export function addFamily(id: string, name: string | null, role: Me["role"] = "young"): void {
  const me = JSON.parse(localStorage.getItem(KEPT) ?? "null") as Kept | null, all = familiesOf(me)
  if (me && !all.some((f) => f.id === id && !f.removed)) localStorage.setItem(KEPT, JSON.stringify({ ...me, families: [...all.filter((f) => f.id !== id), { id, name, role, removed: 0 }] }))
}

/** Calls the server, about the open family unless another is named. Fails with an Error whose message is the server's code, or "offline"; its cause is all that the server said. */
export async function api<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown, family = open): Promise<T> {
  const sent = body === undefined ? {} : body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }
  const r = await ask(`/api/${path}`, { method, ...sent }, family)
  const text = await r.text().catch(() => "")
  let data = {} as T & { error?: string; home?: boolean }
  try { data = JSON.parse(text) as typeof data } catch { /* a page of Cloudflare's own, or half an answer */ }
  if (r.ok) return data
  // over the free requests of the day, Cloudflare answers in our server's place
  if (!data.error && (r.status === 429 || /\b1027\b/.test(text))) throw new Error("limit")
  if (data.error === "signed-out") { void keep(null); session.home = data.home ?? session.home }
  if (data.error === "not-in-family" && family === open) void refresh()
  throw new Error(data.error ?? "other", { cause: data })
}

/** Asks the server who we are and gives its answer; without one the last stands. */
export async function refresh(path?: string): Promise<Account | undefined> {
  const account = await api<Account>("GET", "me").catch(() => undefined)
  if (account) await keep(account, path)
  return account
}
/** `next`: where to go on, if it is in another family than the open one. */
async function entered(path: string, body: object, next = "/"): Promise<void> {
  await api("POST", path, { ...body, device: deviceName, lang }).catch(async (e: unknown) => {
    // perhaps used a moment ago by this very phone, which lost the network before it knew
    await refresh(next)
    if (!session.me) throw e
  })
  if (!session.me) await keep(await api<Account>("GET", "me"), next)
}
/** Signs out of this device. Without a network it fails and nothing changes. */
export async function leave(): Promise<void> {
  await turnOff()
  await api("POST", "leave", {})
  await keep(null)
}
export const createHome = (setup: string, name: string) => entered("home", { setup, name })
export const join = (invite: string, name: string) => entered("join", { invite, name }, "/install")
/** Into one more family, with the account one has. Gives which. */
export async function joinToo(invite: string): Promise<string> {
  return (await api<{ home: string }>("POST", "join", { invite })).home
}
export const enterPin = (pin: string, next: string) => entered("pin/use", { pin }, next)
