import { reactive } from "vue"
import { deviceName } from "../device.ts"
import { turnOff } from "./push.ts"
import { lang } from "../words/index.ts"

export interface Me { id: string; name: string; role: "adult" | "young" }

const KEPT = "me"
/** Whoever is signed in, remembered so that the app opens without a network. `home` is false only when no home exists yet. */
export const session = reactive<{ me: Me | null; home: boolean }>({ me: JSON.parse(localStorage.getItem(KEPT) ?? "null") as Me | null, home: true })

function keep(me: Me | null): void {
  session.me = me
  if (me) localStorage.setItem(KEPT, JSON.stringify(me))
  else localStorage.removeItem(KEPT)
}

/** Calls the server. Fails with an Error whose message is the server's code, or "offline". */
export async function api<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const sent = body === undefined ? {} : body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }
  const r = await fetch(`/api/${path}`, { method, ...sent })
    .catch(() => { throw new Error("offline") })
  const text = await r.text().catch(() => "")
  let data = {} as T & { error?: string; home?: boolean }
  try { data = JSON.parse(text) as typeof data } catch { /* a page of Cloudflare's own, or half an answer */ }
  if (r.ok) return data
  // over the free requests of the day, Cloudflare answers in our server's place
  if (!data.error && (r.status === 429 || /\b1027\b/.test(text))) throw new Error("limit")
  if (data.error === "signed-out") { keep(null); session.home = data.home ?? session.home }
  throw new Error(data.error ?? "other")
}

/** Asks the server who we are; without an answer the last one stands. */
export async function refresh(): Promise<void> {
  await api<Me>("GET", "me").then(keep, () => {})
}
async function entered(path: string, body: object): Promise<void> {
  await api("POST", path, { ...body, device: deviceName, lang }).catch(async (e: unknown) => {
    // perhaps used a moment ago by this very phone, which lost the network before it knew
    await refresh()
    if (!session.me) throw e
  })
  if (!session.me) keep(await api<Me>("GET", "me"))
}
/** Signs out of this device. Without a network it fails and nothing changes. */
export async function leave(): Promise<void> {
  await turnOff()
  await api("POST", "leave", {})
  keep(null)
}
export const createHome = (setup: string, name: string) => entered("home", { setup, name })
export const join = (invite: string, name: string) => entered("join", { invite, name })
export const enterPin = (pin: string) => entered("pin/use", { pin })
