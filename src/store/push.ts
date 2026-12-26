import { ref } from "vue"
import { lang } from "../words/index.ts"
import { api } from "./session.ts"

/** "none": this browser cannot. "refused": only the phone's own settings can change it. */
export const reminders = ref<"none" | "off" | "on" | "refused">("none")

/** "1": the person wants them. "2": and the server knows this phone. */
const KEPT = "reminders"
const able = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
/** The phone's side of the app, which on a bad first visit may never settle: then an error, not an endless wait. */
const settled = () => Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, fail) => { setTimeout(fail, 10_000, new Error("other")) })])
const base64url = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")

/** One at a time, in all the windows of the app together: two that ask for an address at once get two, and only the last one works. */
const alone = <T>(work: () => Promise<T>): Promise<T> => ("locks" in navigator ? navigator.locks.request("reminders", work) as Promise<T> : work())

/** Gives the server this phone's address for messages. Phones drop it now and then, so every opening does it again. */
const register = () => alone(async (): Promise<void> => {
  const { pushManager } = await settled(), { key } = await api<{ key: string }>("GET", "push")
  if (!key) throw new Error("other")
  let mine = await pushManager.getSubscription()
  const madeWith = mine?.options.applicationServerKey
  if (mine && madeWith && base64url(madeWith) !== key) { await mine.unsubscribe(); mine = null }
  mine ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  const { endpoint, keys } = mine.toJSON()
  await api("PUT", "push", { endpoint, keys, lang })
  localStorage.setItem(KEPT, "2")
  reminders.value = "on"
})

let busy = false
/** Says how things stand and, where they are wanted, registers this phone again. For every opening. */
export async function lookAtReminders(): Promise<void> {
  if (!able) return
  if (Notification.permission !== "granted") { reminders.value = Notification.permission === "denied" ? "refused" : "off"; return }
  const kept = localStorage.getItem(KEPT)
  reminders.value = kept === "2" ? "on" : "off"
  if (!kept || busy) return
  busy = true
  // without a network the last registration stands; if the server said no, the button comes back
  await register().catch((e: Error) => { if (e.message !== "offline") { localStorage.setItem(KEPT, "1"); reminders.value = "off" } })
  busy = false
}
// what the person changes in the phone's settings
if (able) void navigator.permissions?.query({ name: "notifications" }).then((p) => { p.onchange = lookAtReminders }, () => {})

/** Asks the phone, which asks the person once. */
export async function turnOn(): Promise<void> {
  localStorage.setItem(KEPT, "1")
  const answer = await Notification.requestPermission()
  if (answer !== "granted") { reminders.value = answer === "denied" ? "refused" : "off"; return }
  await register()
}

/** Before signing out: whoever holds the phone next must not get this person's reminders. */
export async function turnOff(): Promise<void> {
  await alone(async () => {
    const mine = able ? await navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()) : null
    if (mine) { await api("DELETE", "push", { endpoint: mine.endpoint }); await mine.unsubscribe() }
    localStorage.removeItem(KEPT)
  })
  await lookAtReminders()
}
