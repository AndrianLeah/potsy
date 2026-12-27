// The phone's own storage fails, as it does on iPhones after a while in the background. Nothing done may be lost for it.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type Device, type House, kept, look, openHouse, picture, sent, tell } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => { house = await openHouse(); elena = (await house.person("Elena")).page }, 60_000)
afterAll(async () => { await house?.close() })

type Failing = "open" | "read" | "write" | ""
interface Hands { db?: IDBDatabase; failing: Failing }
/** A phone whose storage this test can break: at the next opening, or now. */
async function fragile(name: string): Promise<Device> {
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
    IDBDatabase.prototype.transaction = function (...a) { if (w.failing === "write" && a[1] === "readwrite") throw new DOMException("full", "QuotaExceededError"); return begin.apply(this, a) }
  })
  await d.page.evaluate(async () => { await navigator.serviceWorker.ready })
  return d
}
const breakAt = (p: Page, how: Failing) => p.evaluate((how) => { sessionStorage.setItem("failing", how) }, how)
const breakNow = (p: Page, how: Failing) => p.evaluate((how) => { (window as unknown as Hands).failing = how }, how)
const all = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: Record<"plant" | "answer", { id: string; plant: string; name: string; photo: string | null; kind: string; undone: number }[]> }).rows
async function plant(name: string): Promise<string> { const id = crypto.randomUUID(); await tell(elena, add("plant", { name, pot: "small" }, id)); return id }

for (const how of ["open", "read"] as const) {
  test(`the storage cannot be ${how === "open" ? "opened" : "read"} when the app starts: what had not left yet is still there`, async () => {
    const id = await plant(`Menta ${how}`), { page, context } = await fragile(how === "open" ? "Marta" : "Nora")
    await context.setOffline(true)
    await page.goto(`/plant/${id}`)
    await page.locator("input[type=file]").setInputFiles(await picture(page))
    await page.locator(".photo.large img").waitFor()
    await button(page, "Annaffiata").click()
    await page.goto("/add")
    await page.locator("input[type=file][multiple]").setInputFiles(await picture(page, "#a33"))
    await page.getByLabel("Nome della pianta").fill("Da finire")

    await breakAt(page, how)
    await page.goto("/")
    await context.setOffline(false)
    // the app goes on without it: everything comes from the server
    await page.getByText(`Menta ${how}`).waitFor({ timeout: 8000 })
    await breakAt(page, "")
    await page.goto("/")
    await expect.poll(async () => (await all()).answer.filter((a) => a.plant === id).map((a) => a.kind).sort()).toEqual(["photo", "watered"])
    const photo = await expect.poll(async () => (await all()).plant.find((p) => p.id === id)!.photo).not.toBeNull().then(async () => (await all()).plant.find((p) => p.id === id)!.photo)
    await expect.poll(async () => (await elena.request.get(`/api/photo/${photo}`)).status()).toBe(200)
    await page.goto("/add/names")
    expect(await page.getByLabel("Nome della pianta").inputValue()).toBe("Da finire")
    await context.close()
  }, 30_000)
}

test("the storage can be read again while the app is open: what waited there leaves then, not after something newer", async () => {
  const id = await plant("Origano"), { page, context } = await fragile("Pia"), called = async () => (await all()).plant.find((p) => p.id === id)!.name
  // not setOffline: Chrome lets go of it for an instant while the page changes
  await context.route("**/api/sync", (r) => r.abort())
  await page.goto(`/plant/${id}/edit`)
  await page.getByLabel("Nome della pianta").fill("Uno")
  await button(page, "Salva").click()
  await page.getByRole("heading", { name: "Uno" }).waitFor()
  await breakAt(page, "read")
  await page.goto("/")
  await context.unroute("**/api/sync")
  await look(page)
  await page.getByText("Origano").waitFor()
  await breakAt(page, ""); await breakNow(page, "")
  await look(page)
  await expect.poll(called).toBe("Uno")
  await page.goto(`/plant/${id}/edit`)
  await page.getByLabel("Nome della pianta").fill("Due")
  await button(page, "Salva").click()
  await expect.poll(called).toBe("Due")
  await page.goto("/")
  await look(page)
  expect(await called()).toBe("Due")
  await context.close()
})

test("the storage is lost while the app is open: it is opened again, nothing is missing and nothing old comes back", async () => {
  const id = await plant("Timo"), { page, context } = await fragile("Ugo")
  const rename = async (name: string) => { await page.getByRole("button", { name: "Modifica" }).click(); await page.getByLabel("Nome della pianta").fill(name); await button(page, "Salva").click(); await page.getByRole("heading", { name }).waitFor() }
  await context.setOffline(true)
  await page.goto(`/plant/${id}`)
  await rename("Uno")
  await page.evaluate(() => { (window as unknown as Hands).db!.close() })
  await context.setOffline(false)
  await expect.poll(async () => (await all()).plant.find((p) => p.id === id)!.name).toBe("Uno")
  await rename("Due")
  await expect.poll(async () => (await all()).plant.find((p) => p.id === id)!.name).toBe("Due")
  await context.setOffline(true)
  await button(page, "Annaffiata").click()
  await expect.poll(async () => (await kept(page)).waiting).toBe(1)
  await page.goto(`/plant/${id}`)
  await page.getByRole("heading", { name: "Due" }).waitFor()
  await context.setOffline(false)
  await sent(page)
  const rows = await all()
  expect([rows.plant.find((p) => p.id === id)!.name, rows.answer.filter((a) => a.plant === id).length]).toEqual(["Due", 1])
  await context.close()
})

test("nothing can be saved and there is no network: the list says to keep the app open, until it can", async () => {
  const id = await plant("Alloro"), { page, context } = await fragile("Sara")
  await page.goto("/")
  await context.setOffline(true)
  await breakNow(page, "write")
  await page.getByText("Alloro").click()
  await button(page, "Annaffiata").click()
  await button(page, "Indietro").click()
  await page.getByText("Non chiudere l'app: il telefono non riesce a salvare").waitFor()
  await breakNow(page, "")
  await page.getByText("Alloro").click()
  await button(page, "Annulla").waitFor()
  await page.evaluate(() => dispatchEvent(new Event("online")))
  await expect.poll(async () => (await kept(page)).waiting).toBe(1)
  await button(page, "Indietro").click()
  await page.getByText("Rispondi pure: parte tutto quando torna").waitFor()
  await page.goto("/")
  await context.setOffline(false)
  await expect.poll(async () => (await all()).answer.filter((a) => a.plant === id).length).toBe(1)
  await context.close()
})

test("the phone has thrown a photo away before sending it: the plant asks for one again", async () => {
  const id = await plant("Salvia"), { page, context } = await house.person("Ivo")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.goto(`/plant/${id}`)
  await page.locator("input[type=file]").setInputFiles(await picture(page))
  await page.locator(".photo.large img").waitFor()
  await page.evaluate(() => caches.delete("photos"))
  await page.goto(`/plant/${id}`)
  await context.setOffline(false)
  await button(page, "Aggiungi una foto").waitFor()
  await expect.poll(async () => (await all()).plant.find((p) => p.id === id)!.photo).toBeNull()
  await context.close()
})

test("a photo that is nowhere is asked for less and less often", async () => {
  const photo = crypto.randomUUID()
  await tell(elena, add("plant", { name: "Edera", pot: "small", photo }))
  const { page, context } = await house.person("Bruno")
  let asked = 0
  page.on("request", (r) => { if (r.url().includes(photo)) asked++ })
  await context.clock.install()
  await page.goto("/")
  await page.getByText("Edera").waitFor()
  for (let i = 0; i < 60; i++) { await context.clock.runFor(60_000); await page.waitForTimeout(15) }
  expect(asked).toBeGreaterThan(3)
  expect(asked).toBeLessThan(14)
  await context.close()
})

test("two windows of the app: signing out in one also sends what the other had left", async () => {
  const id = await plant("Pilea"), { page, context } = await house.person("Paolo")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.goto("/settings")
  const other = await context.newPage()
  await other.goto(`/plant/${id}`)
  await context.setOffline(true)
  await button(other, "Annaffiata").click()
  await button(other, "Annulla").waitFor()
  await other.close()
  await context.setOffline(false)
  await look(page)
  await button(page, "Esci").click()
  await page.waitForURL("**/enter")
  expect((await all()).answer.filter((a) => a.plant === id).length).toBe(1)
  await context.close()
})

test("a phone that still has the copy of an older version opens it: everything stays, and the new kinds of rows arrive", async () => {
  const id = await plant("Ortica"), { page, context } = await house.person("Vera")
  await look(page)
  await context.route("**/api/sync", (r) => r.abort())
  await page.goto(`/plant/${id}`)
  await button(page, "Annaffiata").click()
  await button(page, "Annulla").waitFor()
  // as version 1 left it
  await page.goto("/icons/192.png")
  await page.evaluate(() => new Promise<void>((done, fail) => {
    const asked = indexedDB.open("potsy")
    asked.onsuccess = async () => {
      const db = asked.result, names = [...db.objectStoreNames].filter((s) => s !== "home" && s !== "weather"), t = db.transaction(names), kept: [string, unknown[], IDBValidKey[], string | null][] = []
      for (const s of names) { const o = t.objectStore(s); await new Promise<void>((next) => { const all = o.getAll(), keys = o.getAllKeys(); keys.onsuccess = () => { kept.push([s, all.result, keys.result, o.keyPath as string | null]); next() } }) }
      db.close(); indexedDB.deleteDatabase("potsy")
      const old = indexedDB.open("potsy", 1)
      old.onerror = () => fail(old.error)
      old.onupgradeneeded = () => { for (const [s, rows, keys, path] of kept) { const o = old.result.createObjectStore(s, path ? { keyPath: path } : s === "pack" ? { autoIncrement: true } : {}); rows.forEach((r, i) => { if (path) o.put(r); else o.put(r, keys[i]) }) } }
      old.onsuccess = () => { old.result.close(); done() }
    }
  }))
  await page.goto(`/plant/${id}`)
  await page.getByText("Annaffiata oggi").waitFor()
  expect(await kept(page)).toMatchObject({ waiting: 1, home: 0 })
  await context.unroute("**/api/sync")
  await look(page)
  await expect.poll(async () => (await all()).answer.filter((a) => a.plant === id).length).toBe(1)
  expect(await kept(page)).toMatchObject({ home: 1 })
  await context.close()
})
