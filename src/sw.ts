// Keeps the app on the phone, so that it opens with or without a network, and shows the reminders. Never answers for /api/.
import { type Arrived, noticeOf } from "./notice.ts"

const sw = self as unknown as ServiceWorkerGlobalScope
/** Written by the build: every file of the app, and a name that changes when one of them does. */
declare const __FILES__: string[], __VERSION__: string

const KEEP = `app-${__VERSION__}`

sw.addEventListener("install", (e) => {
  e.waitUntil(caches.open(KEEP).then((c) => c.addAll(__FILES__.map((f) => new Request(f, { cache: "reload" })))).then(() => sw.skipWaiting()))
})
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
