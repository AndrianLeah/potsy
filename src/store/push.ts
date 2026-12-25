import { ref } from "vue"
import { api } from "./session.ts"

/** "none": this browser cannot. "refused": only the phone's own settings can change it. */
export const reminders = ref<"none" | "off" | "on" | "refused">("none")

const KEPT = "reminders"
const able = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
const wanted = () => localStorage.getItem(KEPT) === "1"
const base64url = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")

/** Gives the server this phone's address for messages. Phones drop it now and then, so every opening does it again. */
async function register(): Promise<void> {
  const { pushManager } = await navigator.serviceWorker.ready, { key } = await api<{ key: string }>("GET", "push")
  if (!key) throw new Error("other")
  let mine = await pushManager.getSubscription()
  const madeWith = mine?.options.applicationServerKey
  if (mine && madeWith && base64url(madeWith) !== key) { await mine.unsubscribe(); mine = null }
  mine ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  const { endpoint, keys } = mine.toJSON()
  await api("PUT", "push", { endpoint, keys })
}

let done = false
async function look(): Promise<void> {
  if (!able) return
  if (Notification.permission !== "granted") { done = false; reminders.value = Notification.permission === "denied" ? "refused" : "off"; return }
  if (!wanted()) { reminders.value = "off"; return }
  reminders.value = "on"
  if (done) return
  done = true
  // without a network the old registration stands; the next opening tries again
  await register().catch(() => { done = false })
}

let watching = false
/** Follows what the person changes in the phone's settings. */
export function watchReminders(): void {
  if (!able) return
  void look()
  if (watching) return
  watching = true
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void look() })
  void navigator.permissions?.query({ name: "notifications" }).then((p) => { p.onchange = look }, () => {})
}

/** Asks the phone, which asks the person once. */
export async function turnOn(): Promise<void> {
  localStorage.setItem(KEPT, "1")
  const answer = await Notification.requestPermission()
  if (answer !== "granted") { reminders.value = answer === "denied" ? "refused" : "off"; return }
  await register()
  done = true
  reminders.value = "on"
}

/** Before signing out: whoever holds the phone next must not get this person's reminders. */
export async function turnOff(): Promise<void> {
  localStorage.removeItem(KEPT); done = false
  const mine = able ? await navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()) : null
  if (mine) { await api("DELETE", "push", { endpoint: mine.endpoint }).catch(() => {}); await mine.unsubscribe() }
  if (able) await look()
}
