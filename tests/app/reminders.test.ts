import type { BrowserContext, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { type House, openHouse, SETUP } from "./house.ts"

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
    let made: unknown = null
    PushManager.prototype.getSubscription = async () => made as PushSubscription
    PushManager.prototype.subscribe = async (o) => {
      if (typeof o?.applicationServerKey !== "string" || o.applicationServerKey.length !== 87) throw new Error("no key")
      const json = { endpoint: "https://push.example/phone", keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } }
      return (made = { ...json, options: { applicationServerKey: null }, toJSON: () => json, unsubscribe: async () => { made = null; return true } }) as unknown as PushSubscription
    }
  }, kind)
  await page.goto("/")
  await allow(page, context, setting)
  const r = await elena.request.post("/api/invite", { data: { name, role: "adult" } })
  await page.goto(new URL(((await r.json()) as { link: string }).link).pathname)
  await button(page, "Entra").click()
  await button(page, "Continua nel browser").click()
  await page.getByText(`Ciao ${name}`).waitFor()
  return { page, context, errors }
}
const registered = (p: Page) => p.waitForRequest((r) => r.method() === "PUT" && r.url().endsWith("/api/push"))

test("one tap switches reminders on, and each opening registers the phone again", async () => {
  const { page, errors } = await person("Bruno", "android", "granted")
  const [r] = await Promise.all([registered(page), button(page, "Accendi gli avvisi").click()])
  expect(r.postDataJSON()).toEqual({ endpoint: "https://push.example/phone", keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } })
  await page.getByText("Gli avvisi sono accesi").waitFor()
  await Promise.all([registered(page), page.reload()])
  await page.getByText("Gli avvisi sono accesi").waitFor()
  expect(errors).toEqual([])
})

test("refused, it says where to turn them on, and notices by itself when they are", async () => {
  const { page, context } = await person("Marta", "android", "prompt")
  await page.evaluate(() => { Notification.requestPermission = async () => "denied" })
  await button(page, "Accendi gli avvisi").click()
  await allow(page, context, "denied")
  await page.getByText("Gli avvisi sono spenti. Tieni premuta l'icona di Vasetto, poi Info app, Notifiche.").waitFor()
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

test("a message that arrives is shown", async () => {
  const { page, context } = await person("Ugo", "android", "granted")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  const cdp = await context.newCDPSession(page), ids: string[] = []
  cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => { ids.push(...e.registrations.filter((r) => !r.isDeleted).map((r) => r.registrationId)) })
  await cdp.send("ServiceWorker.enable")
  await expect.poll(() => ids.length).toBeGreaterThan(0)
  await cdp.send("ServiceWorker.deliverPushMessage", { origin: house.url, registrationId: ids[0]!, data: JSON.stringify({ web_push: 8030, notification: { title: "Un'occhiata alle piante?", body: "18:30", data: { count: 1, sent: 1 } } }) })
  await expect.poll(() => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.body]))).toEqual([["Un'occhiata alle piante?", "18:30"]])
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
  const { page, context } = await person("Leo", "android", "granted")
  await Promise.all([registered(page), button(page, "Accendi gli avvisi").click()])
  await page.getByText("Gli avvisi sono accesi").waitFor()
  await page.evaluate(() => {
    const seen = ((window as unknown as { seen: string[] }).seen = [] as string[])
    navigator.clearAppBadge = async () => { seen.push("number cleared") }
    ServiceWorkerRegistration.prototype.update = async function () { seen.push("new version looked for"); return this }
  })
  await Promise.all([registered(page), page.waitForRequest("**/api/me"), back(page)])
  await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen.sort())).toEqual(["new version looked for", "number cleared"])
  await context.setOffline(true)
  await back(page)
  await page.getByText("Aprirla senza rete").locator("..").getByText("Fatto").waitFor()
})

test("when the app could not settle on the phone, the button says so instead of doing nothing", async () => {
  const { page } = await person("Eva", "android", "granted")
  await page.evaluate(() => { Object.defineProperty(navigator.serviceWorker, "ready", { value: new Promise(() => {}) }) })
  await page.clock.install()
  await button(page, "Accendi gli avvisi").click()
  await expect.poll(async () => { await page.clock.runFor(11_000); return page.getByText("Qualcosa non va. Riprova tra poco.").count() }).toBe(1)
})
