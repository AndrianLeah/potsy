// Step 1 only: what this phone managed to do, kept here until the person sends it.
import { reactive } from "vue"
import { device, installed } from "../device.ts"
import { api, session } from "./session.ts"

const KEPT = "trial"
export const results = reactive<Record<string, string>>(JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Record<string, string>)
export function note(check: string, outcome: string): void {
  results[check] = outcome
  localStorage.setItem(KEPT, JSON.stringify(results))
}

/** What can be told just from how the app was opened. */
export function noteOpening(): void {
  if (installed) note("icon", "yes")
  if (installed && session.me && !results["signed-in"]) note("signed-in", "alone")
  if (!navigator.onLine && session.me) {
    const days = new Set((results.offline ?? "").split(",").filter(Boolean)).add(new Date().toISOString().slice(0, 10))
    note("offline", [...days].slice(-3).join(","))
  }
}

/** Reads what the worker wrote down: when each message was sent, shown and tapped. */
export async function readReminders(): Promise<void> {
  if (!("caches" in window)) return
  const kept = await caches.open("trial"), all: { sent: number; shown: number; tapped?: number }[] = []
  for (const k of await kept.keys()) all.push(await (await kept.match(k))!.json())
  all.sort((a, b) => a.sent - b.sent).slice(-9).forEach(({ sent, shown, tapped }, i) => {
    const after = (t: number) => `${Math.round((t - sent) / 1000)}s`
    note(`reminder-${i + 1}`, `${new Date(sent).toISOString().replace(/\.\d+/, "")} shown ${after(shown)}${tapped ? ` tapped ${after(tapped)}` : ""}`)
  })
}

async function system(): Promise<string> {
  const ua = navigator.userAgent, ios = /OS (\d+)_(\d+)/.exec(ua), browser = /(?:Chrome|Version|Firefox)\/(\d+)/.exec(ua)?.[1] ?? ""
  if (device === "iphone") return `iOS ${ios ? `${ios[1]}.${ios[2]}` : ""} Safari ${browser}`.trim()
  const more = await (navigator as { userAgentData?: { getHighEntropyValues(k: string[]): Promise<{ platformVersion?: string }> } }).userAgentData?.getHighEntropyValues(["platformVersion"]).catch(() => null)
  return `${device === "android" ? "Android" : "Computer"} ${(more?.platformVersion ?? "").replace(/[^\d.]/g, "")} browser ${browser}`.replace(/ +/g, " ").trim()
}
export async function sendResults(): Promise<void> {
  const id = localStorage.getItem("trial-device") ?? crypto.randomUUID()
  localStorage.setItem("trial-device", id)
  await readReminders()
  await api("POST", "trial", { device: id, system: await system(), checks: { ...results } })
}
