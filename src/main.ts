import { createApp, watch } from "vue"
import App from "./App.vue"
import { installed } from "./device.ts"
import { router } from "./router.ts"
import { openHouse } from "./store/house.ts"
import { lookAtReminders } from "./store/push.ts"
import { refresh, session } from "./store/session.ts"
import { belongs, exchange, keepInStep } from "./store/sync.ts"
import "./style.css"
import { loadWords } from "./words/index.ts"

/** For each time the app comes in front of the person: opened, or brought back from memory without loading anything. */
function opened(): void {
  navigator.clearAppBadge?.().catch(() => {})
  if (session.me) { void lookAtReminders(); void exchange() }
  if (!location.pathname.startsWith("/i/") || session.me) void refresh()
}

function start(): void {
  // before anything is drawn: what one person left on this phone is not shown to the next
  watch(() => session.me?.id, (id) => { if (id) void belongs().then(exchange) }, { flush: "sync" })
  createApp(App).use(router).mount("#app")
  // The app opens with what it remembers; the server's answer may then move it.
  watch(() => session.me, (me) => {
    if (!me) void router.replace("/enter")
    // signed in, but this app did not remember it: a new icon on an iPhone may start like this
    else if (router.currentRoute.value.path === "/enter") void router.replace("/")
  })
  watch(() => session.me !== null, (isIn) => { if (isIn) void lookAtReminders() })
  opened()
  keepInStep()
  // the phone may otherwise make room by throwing away photos and answers that have not left yet
  if (installed) void navigator.storage?.persist?.().catch(() => {})
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return
    opened()
    void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {})
  })
}

/** The words did not arrive, so these are in two languages. Only a first visit can meet this: later the phone has them. */
function tryAgain(): void {
  document.querySelector("#app")!.replaceChildren(Object.assign(document.createElement("a"), { href: location.pathname, textContent: "Riprova · Try again", className: "page" }))
}

void Promise.all([loadWords(), openHouse()]).then(start, tryAgain)

if (import.meta.env.PROD) void navigator.serviceWorker?.register("/sw.js")
