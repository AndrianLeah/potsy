import { globSync, readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { unzipSync } from "fflate"
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { restoreSql } from "../../server/restore.ts"
import { add, button, copies as says, type House, kept, look, openHouse, picture, sent, tell } from "./house.ts"

const DAY = 86_400_000, basil = crypto.randomUUID()
let house: House, elena: Page
beforeAll(async () => {
  house = await openHouse()
  elena = (await house.person("Elena")).page
  await tell(elena, add("plant", { name: "L'erba \"buona\" 🌿", pot: "small" }, basil), add("answer", { plant: basil, kind: "watered", at: Date.now() - DAY }))
}, 60_000)
afterAll(async () => { await house?.close() })

const fact = (page: Page, label: string) => page.locator(".fact", { hasText: label }).locator("b")

test("Settings says when the last copy was made and how much room the photos take", async () => {
  const { page, errors } = await house.person("Bruno")
  await page.goto("/settings")
  await expect.poll(() => fact(page, "Ultima copia").textContent()).toBe("Non ancora")
  await says(page, { copied: Date.now() - DAY, photos: 12 })
  await look(page)
  await expect.poll(() => fact(page, "Ultima copia").textContent()).toBe("Ieri")
  expect(await fact(page, "Spazio usato dalle foto").textContent()).toMatch(/^12\s?%$/)
  expect(await page.getByText("Lo spazio per le foto è quasi finito").count()).toBe(0)
  await says(page, { copied: Date.now(), photos: 80 })
  await look(page)
  await page.getByText("Lo spazio per le foto è quasi finito").waitFor()
  expect(await fact(page, "Ultima copia").textContent()).toBe("Oggi")
  expect(errors).toEqual([])
})

test("Today says when the copies have stopped: only to an adult, only after there was one, and not for being offline", async () => {
  const { page, context } = await house.person("Paolo"), stopped = page.getByText("La copia di notte si è fermata")
  for (const [copied, shown] of [[null, 0], [Date.now() - 2 * DAY, 0], [Date.now() - 4 * DAY, 1]] as const) {
    await says(page, { copied, photos: 0 }); await look(page)
    await expect.poll(() => stopped.count(), { message: String(copied) }).toBe(shown)
  }
  // what this phone remembers is old: that says nothing of the copies
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  // the pretend answers would come also without a network
  await page.unroute("**/api/sync")
  await context.setOffline(true)
  await page.reload()
  await page.getByText("Senza rete").waitFor()
  expect(await stopped.count()).toBe(0)
  await context.close()

  const { page: young } = await house.person("Marta", { role: "young" })
  await says(young, { copied: Date.now() - 4 * DAY, photos: 90 }); await look(young)
  await young.waitForTimeout(200)
  expect(await young.getByText("La copia di notte si è fermata").count()).toBe(0)
  await young.goto("/settings"); await young.getByLabel("Lingua").waitFor()
  expect(await young.getByText("I tuoi dati").count()).toBe(0)
})

/** Puts what was saved into an empty home and says what is in it. */
function restored(zip: Uint8Array) {
  const files = unzipSync(zip), text = Object.fromEntries(Object.entries(files).filter(([n]) => n.endsWith(".json")).map(([n, b]) => [n, new TextDecoder().decode(b)]))
  const db = { DB: new DatabaseSync(":memory:"), PHOTOS: new DatabaseSync(":memory:") }
  for (const [name, path] of [["DB", "migrations"], ["PHOTOS", "migrations-photos"]] as const) for (const f of globSync(`${path}/*.sql`).sort()) db[name].exec(readFileSync(f, "utf8"))
  for (const { db: to, sql } of restoreSql(text, (path) => files[path])) db[to].exec(sql)
  return { files: Object.keys(files), plants: db.DB.prepare("SELECT name FROM plant").all().map((p) => p.name), answers: db.DB.prepare("SELECT count(*) AS n FROM answer").get()!.n, people: db.DB.prepare("SELECT p.name, hex(f.bytes) AS bytes FROM person p JOIN portrait f ON f.id = p.picture").all().map((p) => ({ ...p })), photos: db.PHOTOS.prepare("SELECT id, hex(full) AS full, hex(small) AS small FROM photo").all() as { id: string; full: string; small: string }[] }
}
const all = (page: Page) => page.getByRole("button", { name: /Scarica tutto/ })

test("everything in one file, which goes back into an empty home with every photo, those of the people too", async () => {
  await look(elena)
  // answered is not yet kept, and the page of a plant that this phone does not have opens the list
  await expect.poll(async () => (await kept(elena)).plant).toBe(1)
  await elena.goto(`/plant/${basil}/edit`)
  await elena.locator("input[type=file]").setInputFiles(await picture(elena))
  await elena.locator("form img, .page img").first().waitFor()
  await button(elena, "Salva").click()
  await sent(elena)
  await expect.poll(() => elena.evaluate(() => JSON.parse(localStorage.getItem("photos") ?? "[]").length)).toBe(0)

  const face = crypto.randomUUID()
  expect((await elena.request.put(`/api/portrait/${face}`, { multipart: { photo: await picture(elena, "#33c") } })).ok()).toBe(true)

  // from a device that has seen it only small, in the list
  const { page, errors } = await house.person("Elena")
  await page.goto("/settings")
  const [file] = await Promise.all([page.waitForEvent("download"), all(page).click()])
  expect(file.suggestedFilename()).toMatch(/^potsy-\d{4}-\d\d-\d\d\.zip$/)
  const back = restored(readFileSync(await file.path()))
  expect(back.plants).toEqual(["L'erba \"buona\" 🌿"])
  // the photo is one of them
  expect(back.answers).toBe(2)
  expect(back.photos).toHaveLength(1)
  for (const [size, query] of [["full", ""], ["small", "?small"]] as const) expect(back.photos[0]![size]).toBe((await (await page.request.get(`/api/photo/${back.photos[0]!.id}${query}`)).body()).toString("hex").toUpperCase())
  const hex = async (path: string) => (await (await page.request.get(path)).body()).toString("hex").toUpperCase()
  expect(back.people).toEqual([{ name: "Elena", bytes: await hex(`/api/portrait/${face}`) }])
  // it can be asked for again, and what was fetched for it does not fill the phone
  await Promise.all([page.waitForEvent("download"), all(page).click()])
  expect(await page.evaluate(async (id) => (await caches.match(`/api/photo/${id}`)) !== undefined, back.photos[0]!.id)).toBe(false)
  expect(errors).toEqual([])
})

test("on an iPhone it is handed over with a second tap, as the phone wants", async () => {
  const { page } = await house.person("Elena", { kind: "iphone" })
  await page.addInitScript(() => {
    const w = window as unknown as { shared: { name: string; type: string; size: number }[] }
    w.shared = []
    navigator.canShare = () => true
    navigator.share = async (d) => { if (!navigator.userActivation.isActive) throw new DOMException("", "NotAllowedError"); if (w.shared.length) throw new DOMException("", "AbortError"); const f = d!.files![0]!; w.shared.push({ name: f.name, type: f.type, size: f.size }) }
  })
  await page.goto("/settings")
  await all(page).click()
  const save = page.getByRole("button", { name: /Salva il file/ })
  await save.click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: object[] }).shared)).toEqual([{ name: expect.stringMatching(/^potsy-.+\.zip$/), type: "application/zip", size: expect.any(Number) }])
  // closed without choosing: nothing went wrong, and it can be saved again
  await save.click()
  await page.waitForTimeout(100)
  expect(await page.getByRole("alert").count()).toBe(0)
  expect(await save.count()).toBe(1)
})

test("the network goes halfway: it says so, gives no half file, and starts again", async () => {
  const { page, context } = await house.person("Elena")
  await page.goto("/settings")
  let files = 0
  page.on("download", () => { files++ })
  await context.route("**/api/photo/**", (r) => r.abort())
  await all(page).click()
  await page.getByRole("alert").getByText("Non c'è rete").waitFor()
  await context.unroute("**/api/photo/**")
  await context.route("**/api/photo/**", (r) => r.fulfill({ status: 500, json: { error: "other" } }))
  await all(page).click()
  await page.getByRole("alert").getByText("Qualcosa non va").waitFor()
  expect(files).toBe(0)
  await context.unroute("**/api/photo/**")
  await Promise.all([page.waitForEvent("download"), all(page).click()])
  expect(await page.getByRole("alert").count()).toBe(0)
})
