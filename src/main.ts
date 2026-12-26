import { createApp, watch } from "vue"
import App from "./App.vue"
import "./device.ts"
import { router } from "./router.ts"
import { lookAtReminders } from "./store/push.ts"
import { refresh, session } from "./store/session.ts"
import "./style.css"
import { noteOpening } from "./store/trial.ts"
import { loadWords } from "./words/index.ts"

/** For each time the app comes in front of the person: opened, or brought back from memory without loading anything. */
function opened(): void {
  navigator.clearAppBadge?.().catch(() => {})
  noteOpening()
  if (session.me) void lookAtReminders()
  if (!location.pathname.startsWith("/i/") || session.me) void refresh().then(noteOpening)
}

function start(): void {
  createApp(App).use(router).mount("#app")
  // The app opens with what it remembers; the server's answer may then move it.
  watch(() => session.me, (me) => {
    if (!me) void router.replace("/enter")
    // signed in, but this app did not remember it: a new icon on an iPhone may start like this
    else if (router.currentRoute.value.path === "/enter") void router.replace("/")
  })
  watch(() => session.me !== null, (isIn) => { if (isIn) void lookAtReminders() })
  opened()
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

void loadWords().then(start, tryAgain)

if (import.meta.env.PROD) void navigator.serviceWorker?.register("/sw.js")
