// Keeps the app on the phone, so that it opens with or without a network, and shows the reminders. Never answers for /api/.
import { type Arrived, type Data, noticeOf } from "./notice.ts"

const sw = self as unknown as ServiceWorkerGlobalScope
/** Written by the build: every file of the app, and a name that changes when one of them does. */
declare const __FILES__: string[], __VERSION__: string

// each named once: the build fills in the first it finds
const FILES = __FILES__, KEEP = `app-${__VERSION__}`

/**
 * Takes every file of this version, or none: then the version before goes on, and the next opening tries again.
 * For some seconds after publishing, an old machine may answer, which gives the app's page in place of a file it does not know.
 */
async function take(): Promise<void> {
  const files = await Promise.all(FILES.map(async (path) => {
    const answer = await fetch(path, { cache: "reload" }), page = answer.headers.get("content-type")?.startsWith("text/html") ?? false
    if (!answer.ok || page !== (path === "/")) throw new Error(`${path} is not there yet`)
    // the page itself must be the one that goes with these files
    if (page) for (const [, asks] of (await answer.clone().text()).matchAll(/"(\/assets\/[^"]+)"/g)) if (!FILES.includes(asks!)) throw new Error(`the page still asks for ${asks}`)
    return [path, answer] as const
  }))
  const kept = await caches.open(KEEP)
  await Promise.all(files.map(([path, answer]) => kept.put(path, answer)))
}

sw.addEventListener("install", (e) => { e.waitUntil(take().then(() => sw.skipWaiting())) })
sw.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("app-") && k !== KEEP).map((k) => caches.delete(k)))).then(() => sw.clients.claim()))
})
sw.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return
  // every address of the app is the same page
  e.respondWith(caches.match(request.mode === "navigate" ? "/" : request).then((kept) => kept ?? fetch(request)))
})

sw.addEventListener("push", (e) => {
  const { title, options, count } = noticeOf(e as unknown as Arrived)
  e.waitUntil(Promise.all([sw.registration.showNotification(title, options), count ? navigator.setAppBadge?.(count).catch(() => {}) : undefined]))
})

/** After half a day a message no longer says how things stand: it only opens the app. */
const OLD = 12 * 3_600_000
async function answer(action: string, { plants = [], family }: Data): Promise<void> {
  const post = async (path: string, body: object) => {
    const r = await fetch(`/api/${path}`, { method: "POST", headers: { "content-type": "application/json", ...(family && { "x-home": family }) }, body: JSON.stringify(body) })
    if (!r.ok) throw new Error(String(r.status))
  }
  if (action === "later") { await post("push/later", { endpoint: (await sw.registration.pushManager.getSubscription())?.endpoint }); return }
  const kind = plants.length > 1 ? "all" : "watered", at = Date.now()
  await post("changes", { changes: plants.map((plant) => ({ table: "answer", id: crypto.randomUUID(), add: true, set: { plant, kind, at } })) })
  await navigator.clearAppBadge?.().catch(() => {})
}
/** In front, on the list of the day of that family. */
async function show({ family }: Data): Promise<void> {
  const [open] = await sw.clients.matchAll({ type: "window" })
  if (open) { open.postMessage({ family }); await open.focus() }
  else await sw.clients.openWindow(family ? `/?family=${family}` : "/")
}
sw.addEventListener("notificationclick", (e) => {
  const { notification: n, action } = e, data = (n.data ?? {}) as Data
  n.close()
  if (!action || Date.now() - (data.sent ?? 0) > OLD) { e.waitUntil(show(data)); return }
  // without a network nothing was written: the app opens, where answers wait by themselves. If it may no longer open, the message comes back
  e.waitUntil(answer(action, data).catch(() => show(data)).catch(() => { const { options } = noticeOf({ data: null, notification: { title: n.title, body: n.body, lang: n.lang, data } }); return sw.registration.showNotification(n.title, { ...options, renotify: false, silent: true } as NotificationOptions) }))
})
