import { createApp, watch } from "vue"
import App from "./App.vue"
import { installed } from "./device.ts"
import { onward, router, Trouble } from "./router.ts"
import { loadNames } from "./store/catalogue.ts"
import { none, openTold } from "./store/families.ts"
import { unknown } from "./store/home.ts"
import { openHouse } from "./store/house.ts"
import { mine, open } from "./store/open.ts"
import { recognise } from "./store/recognise.ts"
import { lookAtReminders } from "./store/push.ts"
import { session } from "./store/session.ts"
import { afresh, belongs, exchange, keepInStep, visit } from "./store/sync.ts"
import { left } from "./store/today.ts"
import { anyOpen } from "./store/trouble.ts"
import "./style.css"
import { loadTrouble, loadWords } from "./words/index.ts"

/** The number on the icon: what is left to check. With nothing left, the message about it goes too. */
function number(): void {
  if (session.me && unknown.value) return
  const n = session.me ? left.value : 0
  void (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {})
  if (!n) void navigator.serviceWorker?.getRegistration().then((r) => r?.getNotifications({ tag: mine("day") })).then((all) => all?.forEach((m) => { m.close() })).catch(() => {})
}

/** For each time the app comes in front of the person: opened, or brought back from memory without loading anything. */
function opened(): void {
  number()
  if (session.me) { void lookAtReminders(); void afresh(); void recognise(true) }
  if (!location.pathname.startsWith("/i/") || session.me) void visit()
  // once the screen stands, so that it is there on the first tap and without a network
  if (session.me) setTimeout(() => { void Trouble().catch(() => {}) }, 2000)
}

function start(): void {
  // before anything is drawn: what one person left on this phone is not shown to the next
  watch(() => session.me?.id, (id) => { if (id) void belongs().then(exchange) }, { flush: "sync" })
  createApp(App).use(router).mount("#app")
  // The app opens with what it remembers; the server's answer may then move it.
  watch(() => session.me, (me) => {
    if (!me) void router.replace("/enter")
    // signed in, but this app did not remember it: a new icon on an iPhone may start like this
    else if (router.currentRoute.value.path === "/enter") void router.replace(onward())
  })
  // the last family went to the bin, or came back
  watch(none, (is) => { if (is) void router.replace("/none"); else if (router.currentRoute.value.path === "/none") void router.replace("/") })
  watch(() => session.me !== null, (isIn) => { if (isIn) void lookAtReminders() })
  watch([left, unknown, () => session.me], number)
  // a message was tapped while the app was open; never away from something half written
  navigator.serviceWorker?.addEventListener("message", ({ data }) => {
    const { tab, form } = router.currentRoute.value.meta, { family = open } = data as { family?: string }
    if (!tab || form) return
    if (family === open) void router.push("/")
    else openTold(family).catch(() => router.push("/"))
  })
  opened()
  keepInStep()
  addEventListener("online", () => { void recognise(true) })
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

void Promise.all([loadWords(), loadNames(), openHouse()])
  // the rows about a cure are there from the start, and do not push the others down a moment later
  .then(() => (anyOpen() ? loadTrouble().catch(() => {}) : undefined)).then(start, tryAgain)

if (import.meta.env.PROD) void navigator.serviceWorker?.register("/sw.js")
