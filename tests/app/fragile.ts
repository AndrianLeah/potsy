// A phone whose own storage fails, as it does on iPhones after a while in the background.
import type { Page } from "playwright-core"
import type { Device, House } from "./house.ts"

/** "hang": a write that never ends, instead of one that fails at once. */
type Failing = "open" | "read" | "write" | "hang" | ""
export interface Hands { db?: IDBDatabase; failing: Failing }
/** A phone whose storage this test can break: at the next opening, or now. */
export async function fragile(house: House, name: string): Promise<Device> {
  const d = await house.person(name)
  await d.context.addInitScript(() => {
    const w = window as unknown as Hands, open = IDBFactory.prototype.open, getAll = IDBObjectStore.prototype.getAll, begin = IDBDatabase.prototype.transaction
    w.failing = (sessionStorage.getItem("failing") ?? "") as Failing
    IDBFactory.prototype.open = function (...a) {
      if (w.failing === "open") return {} as IDBOpenDBRequest
      const r = open.apply(this, a)
      r.addEventListener("success", () => { w.db ??= r.result })
      return r
    }
    IDBObjectStore.prototype.getAll = function (...a) { if (w.failing === "read") throw new DOMException("Connection to Indexed Database server lost", "UnknownError"); return getAll.apply(this, a) }
    IDBDatabase.prototype.transaction = function (...a) {
      if (w.failing === "write" && a[1] === "readwrite") throw new DOMException("full", "QuotaExceededError")
      if (w.failing === "hang" && a[1] === "readwrite") return { objectStore: () => new Proxy({}, { get: () => () => ({}) }), commit() {} } as unknown as IDBTransaction
      return begin.apply(this, a)
    }
  })
  await d.page.evaluate(async () => { await navigator.serviceWorker.ready })
  return d
}
export const breakAt = (p: Page, how: Failing) => p.evaluate((how) => { sessionStorage.setItem("failing", how) }, how)
export const breakNow = (p: Page, how: Failing) => p.evaluate((how) => { (window as unknown as Hands).failing = how }, how)
/** This phone knows that what it did has left: the server may have it before, when only the answer was lost. */
export const noted = (p: Page) => p.waitForFunction(() => localStorage.getItem("left"), undefined, { timeout: 5000 })
