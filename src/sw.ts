// Keeps the app on the phone: it opens from here, with or without a network. Never touches /api/.
const sw = self as unknown as ServiceWorkerGlobalScope
/** Written by the build: every file of the app, and a name that changes when one of them does. */
declare const __FILES__: string[], __VERSION__: string

const KEEP = `app-${__VERSION__}`

sw.addEventListener("install", (e) => {
  e.waitUntil(caches.open(KEEP).then((c) => c.addAll(__FILES__.map((f) => new Request(f, { cache: "reload" })))).then(() => sw.skipWaiting()))
})
sw.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== KEEP).map((k) => caches.delete(k)))).then(() => sw.clients.claim()))
})
sw.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return
  // every address of the app is the same page
  e.respondWith(caches.match(request.mode === "navigate" ? "/" : request).then((kept) => kept ?? fetch(request)))
})
