// Keeps the app on the phone, so that it opens with or without a network, and shows the reminders. Never answers for /api/.
import { type Arrived, noticeOf } from "./notice.ts"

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

// Step 1 only: when each message was sent, shown and tapped, for the trial screen.
type Sent = { sent?: number } | null
async function write(data: Sent, what: "shown" | "tapped"): Promise<void> {
  if (!data?.sent) return
  const kept = await caches.open("trial"), at = `/trial/${data.sent}`, old = await kept.match(at)
  await kept.put(at, new Response(JSON.stringify({ sent: data.sent, ...((await old?.json()) as object), [what]: Date.now() })))
}

sw.addEventListener("push", (e) => {
  const { title, options, count } = noticeOf(e as unknown as Arrived)
  e.waitUntil(Promise.all([sw.registration.showNotification(title, options), write(options.data as Sent, "shown"), count ? navigator.setAppBadge?.(count).catch(() => {}) : undefined]))
})
sw.addEventListener("notificationclick", (e) => {
  e.notification.close()
  e.waitUntil(Promise.all([write(e.notification.data as Sent, "tapped"), sw.clients.matchAll({ type: "window" }).then(([open]) => open ? open.focus() : sw.clients.openWindow("/"))]))
})
