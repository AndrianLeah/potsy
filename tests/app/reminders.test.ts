import type { BrowserContext, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { type House, inside, openHouse, SETUP } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => {
  house = await openHouse()
  elena = (await house.device("computer")).page
  await elena.request.post("/api/home", { data: { setup: SETUP, name: "Elena", device: "Computer", lang: "it" } })
}, 60_000)
afterAll(async () => { await house?.close() })

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
/** What the person decided for this app in the phone's settings. */
async function allow(page: Page, context: BrowserContext, setting: "granted" | "denied" | "prompt"): Promise<void> {
  const cdp = await context.newCDPSession(page)
  const { browserContextId } = (await cdp.send("Target.getTargetInfo")).targetInfo
  await cdp.send("Browser.setPermission", { permission: { name: "notifications" }, setting, origin: house.url, browserContextId })
}
/** Someone in, on their first screen. Google's push service is played by the test: a hidden Chrome has none. */
async function person(name: string, kind: "android" | "iphone", setting: "granted" | "denied" | "prompt") {
  const { page, context, errors } = await house.device(kind)
  await page.addInitScript((kind) => {
    if (kind === "iphone") { delete (window as { PushManager?: unknown }).PushManager; return }
    let made: unknown = null, asked = 0
    PushManager.prototype.getSubscription = async () => made as PushSubscription
    PushManager.prototype.subscribe = async (o) => {
      if (typeof o?.applicationServerKey !== "string" || o.applicationServerKey.length !== 87) throw new Error("no key")
      // as in the real one: it takes a while, and two that ask at once get two addresses, of which only the last works
      const json = { endpoint: `https://push.example/phone${asked++ || ""}`, keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } }
      await new Promise((ok) => setTimeout(ok, 300))
      return (made = { ...json, options: { applicationServerKey: null }, toJSON: () => json, unsubscribe: async () => { made = null; return true } }) as unknown as PushSubscription
    }
  }, kind)
  await page.goto("/")
  await allow(page, context, setting)
  const r = await elena.request.post("/api/invite", { data: { name, role: "adult" } })
  await page.goto(new URL(((await r.json()) as { link: string }).link).pathname)
  await button(page, "Entra").click()
  await button(page, "Continua nel browser").click()
  await inside(page)
  await page.goto("/settings")
  return { page, context, errors }
}
const registered = (p: Page) => p.waitForRequest((r) => r.method() === "PUT" && r.url().endsWith("/api/push"))

test("one tap switches reminders on, and each opening registers the phone again", async () => {
  const { page, errors } = await person("Bruno", "android", "granted")
  const [r] = await Promise.all([registered(page), button(page, "Accendi gli avvisi").click()])
  expect(r.postDataJSON()).toEqual({ endpoint: "https://push.example/phone", keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) }, lang: "it" })
  await page.getByText("Gli avvisi sono accesi").waitFor()
  await Promise.all([registered(page), page.reload()])
  await page.getByText("Gli avvisi sono accesi").waitFor()
  expect(errors).toEqual([])
})

test("asked twice at the same moment, by the tap and by the phone's own yes, it registers one address", async () => {
  const { page, context } = await person("Sara", "android", "prompt"), addresses = new Set<string>()
  page.on("request", (r) => { if (r.method() === "PUT" && r.url().endsWith("/api/push")) addresses.add((r.postDataJSON() as { endpoint: string }).endpoint) })
  await page.exposeFunction("yes", () => allow(page, context, "granted"))
  await page.evaluate(() => { Notification.requestPermission = async () => { await (window as unknown as { yes(): Promise<void> }).yes(); return "granted" } })
  await button(page, "Accendi gli avvisi").click()
  await page.getByText("Gli avvisi sono accesi").waitFor()
  await page.waitForTimeout(700)
  expect([...addresses]).toEqual(["https://push.example/phone"])
})

test("refused, it says where to turn them on, and notices by itself when they are", async () => {
  const { page, context } = await person("Marta", "android", "prompt")
  await page.evaluate(() => { Notification.requestPermission = async () => "denied" })
  await button(page, "Accendi gli avvisi").click()
  await allow(page, context, "denied")
  await page.getByText("Gli avvisi sono spenti. Tieni premuta l'icona di Potsy, poi Info app, Notifiche.").waitFor()
  await Promise.all([registered(page), allow(page, context, "granted")])
  await page.getByText("Gli avvisi sono accesi").waitFor()
})

test("an iPhone's browser cannot have them: it leads to the steps that can", async () => {
  const { page } = await person("Paolo", "iphone", "prompt")
  await page.getByText("Su iPhone arrivano solo se metti l'app tra le altre.").waitFor()
  expect(await button(page, "Accendi gli avvisi").count()).toBe(0)
  await button(page, "Metti l'app tra le altre").click()
  await page.getByText("1. Tocca Condividi").waitFor()
})

/** A message as Google hands it over, and what the person taps on it. */
async function messages(page: Page, context: BrowserContext) {
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  const cdp = await context.newCDPSession(page), ids: string[] = []
  cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => { ids.push(...e.registrations.filter((r) => !r.isDeleted).map((r) => r.registrationId)) })
  await cdp.send("ServiceWorker.enable")
  await expect.poll(() => ids.length).toBeGreaterThan(0)
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker")
  return {
    shown: () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.body])),
    arrive: (notification: object) => cdp.send("ServiceWorker.deliverPushMessage", { origin: house.url, registrationId: ids[0]!, data: JSON.stringify({ web_push: 8030, notification }) }),
    tap: (action: string) => worker.evaluate(async (action) => {
      // the types of a page, not of a worker
      const sw = self as unknown as { registration: ServiceWorkerRegistration; clients: { openWindow(): Promise<null> }; NotificationEvent: new (type: string, o: object) => Event & { waitUntil(p: Promise<unknown>): void } }, waits: Promise<unknown>[] = []
      const [notification] = await sw.registration.getNotifications(), e = new sw.NotificationEvent("notificationclick", { notification, action })
      e.waitUntil = (p) => { waits.push(p) }
      self.dispatchEvent(e); await Promise.allSettled(waits)
    }, action),
  }
}
const about = (plants: string[], sent = Date.now()) => ({ title: "2 piante da controllare", body: "Basilico e Menta", lang: "it", data: { tag: "day", count: 2, sent, plants, all: "Tutte annaffiate", later: "Più tardi" } })
const answers = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { answer: { plant: string; kind: string }[] } }).rows.answer

test("a message is shown, and 'All watered' on it answers without opening the app", async () => {
  const ids = [crypto.randomUUID(), crypto.randomUUID()]
  // one more, which stays to check: with nothing left the app itself puts the message away
  await elena.request.post("/api/changes", { data: { changes: [...ids, crypto.randomUUID()].map((id, i) => ({ table: "plant", id, add: true, set: { name: ["Basilico", "Menta", "Alloro"][i], pot: "small" } })) } })
  const { page, context } = await person("Ugo", "android", "granted"), m = await messages(page, context)
  await m.arrive(about(ids))
  await expect.poll(m.shown).toEqual([["2 piante da controllare", "Basilico e Menta"]])
  await m.tap("all")
  await expect.poll(async () => (await answers()).map((a) => a.kind)).toEqual(["all", "all"])
  expect(await m.shown()).toEqual([])
  // an answer that cannot leave is not lost: the message stays
  await m.arrive(about(ids)); await expect.poll(async () => (await m.shown()).length).toBe(1)
  await context.setOffline(true)
  await m.tap("all")
  await expect.poll(async () => (await m.shown()).length).toBe(1)
  await context.setOffline(false)
  // yesterday's message no longer says how things stand: nothing is written
  await m.arrive(about(ids, Date.now() - 13 * 3_600_000)); await page.waitForTimeout(200)
  await m.tap("all")
  expect(await answers()).toHaveLength(2)
})

test("'Later' on a message is told to the server, for this phone", async () => {
  const { page, context } = await person("Ivo", "android", "granted"), m = await messages(page, context), asked: unknown[] = []
  await context.route("**/api/push/later", (r) => { asked.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true } }) })
  await context.serviceWorkers()[0]!.evaluate(() => { PushManager.prototype.getSubscription = async () => ({ endpoint: "https://push.example/ivo" }) as PushSubscription })
  await m.arrive(about([])); await expect.poll(async () => (await m.shown()).length).toBe(1)
  await m.tap("later")
  await expect.poll(() => asked).toEqual([{ endpoint: "https://push.example/ivo" }])
  expect(await m.shown()).toEqual([])
})

test("the number on the icon follows the list, and a finished round puts the message away", async () => {
  const { page, context } = await person("Pia", "android", "granted"), m = await messages(page, context)
  const badges = () => page.evaluate(() => (window as unknown as { seen: number[] }).seen)
  await page.addInitScript(() => {
    const seen = ((window as unknown as { seen: number[] }).seen = [] as number[])
    navigator.setAppBadge = async (n) => { seen.push(n!) }; navigator.clearAppBadge = async () => { seen.push(0) }
  })
  await elena.request.post("/api/changes", { data: { changes: [{ table: "plant", id: crypto.randomUUID(), add: true, set: { name: "Salvia", pot: "small" } }, { table: "plant", id: crypto.randomUUID(), add: true, set: { name: "Timo", pot: "small" } }] } })
  await page.goto("/")
  await expect.poll(async () => (await badges()).at(-1)).toBe(3)
  await button(page, "Ancora umida, Alloro").click()
  await expect.poll(async () => (await badges()).at(-1)).toBe(2)
  await m.arrive(about([])); await expect.poll(async () => (await m.shown()).length).toBe(1)
  await page.getByRole("button", { name: "Annaffiata, Salvia" }).click()
  await expect.poll(async () => (await badges()).at(-1)).toBe(1)
  expect(await m.shown()).toHaveLength(1)
  await page.getByRole("button", { name: "Ancora umida, Timo" }).click()
  await expect.poll(async () => (await badges()).at(-1)).toBe(0)
  await expect.poll(m.shown).toEqual([])
})

/** The phone brings the app back from memory: nothing is loaded again. */
const back = (page: Page) => page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")) })

test("it only says they are on when the server knows this phone", async () => {
  const { page, context } = await person("Ada", "android", "granted")
  await page.route("**/api/push", (r) => r.fulfill({ status: 500, json: {} }))
  await button(page, "Accendi gli avvisi").click()
  await page.getByText("Qualcosa non va. Riprova tra poco.").waitFor()
  await page.reload()
  await button(page, "Accendi gli avvisi").waitFor()
  await page.unroute("**/api/push")
  await Promise.all([registered(page), back(page)])
  await page.getByText("Gli avvisi sono accesi").waitFor()
  // without a network, what was registered stands
  await context.setOffline(true)
  await back(page)
  await page.waitForTimeout(300)
  await page.getByText("Gli avvisi sono accesi").waitFor()
})

test("brought back from memory, the app does what it does when it is opened", async () => {
  const { page } = await person("Leo", "android", "granted")
  await Promise.all([registered(page), button(page, "Accendi gli avvisi").click()])
  await page.getByText("Gli avvisi sono accesi").waitFor()
  await page.evaluate(() => {
    const seen = ((window as unknown as { seen: string[] }).seen = [] as string[])
    ServiceWorkerRegistration.prototype.update = async function () { seen.push("new version looked for"); return this }
  })
  await Promise.all([registered(page), page.waitForRequest("**/api/me"), back(page)])
  await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(["new version looked for"])
})

test("when the app could not settle on the phone, the button says so instead of doing nothing", async () => {
  const { page } = await person("Eva", "android", "granted")
  await page.evaluate(() => { Object.defineProperty(navigator.serviceWorker, "ready", { value: new Promise(() => {}) }) })
  await page.clock.install()
  await button(page, "Accendi gli avvisi").click()
  await expect.poll(async () => { await page.clock.runFor(11_000); return page.getByText("Qualcosa non va. Riprova tra poco.").count() }).toBe(1)
})
