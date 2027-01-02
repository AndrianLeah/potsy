// The phone's own storage fails, as it does on iPhones after a while in the background. Nothing done may be lost for it.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { breakAt, breakNow, fragile, type Hands, noted } from "./fragile.ts"
import { add, button, cut, type House, kept, look, openHouse, picture, rejoin, sent, tell } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => { house = await openHouse(); elena = (await house.person("Elena")).page }, 60_000)
afterAll(async () => { await house?.close() })

const all = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: Record<"plant" | "answer", { id: string; plant: string; name: string; photo: string | null; kind: string; undone: number }[]> }).rows
async function plant(name: string): Promise<string> { const id = crypto.randomUUID(); await tell(elena, add("plant", { name, pot: "small" }, id)); return id }

for (const how of ["open", "read"] as const) {
  test(`the storage cannot be ${how === "open" ? "opened" : "read"} when the app starts: what had not left yet is still there`, async () => {
    const id = await plant(`Menta ${how}`), { page, context } = await fragile(house, how === "open" ? "Marta" : "Nora")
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
  const id = await plant("Origano"), { page, context } = await fragile(house, "Pia"), called = async () => (await all()).plant.find((p) => p.id === id)!.name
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
  const id = await plant("Timo"), { page, context } = await fragile(house, "Ugo")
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
  const id = await plant("Alloro"), { page, context } = await fragile(house, "Sara")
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

test("nothing can be written: what has left does not go once more from the old copy, over something newer", async () => {
  const id = await plant("Cedro"), { page, context } = await fragile(house, "Dario"), called = async () => (await all()).plant.find((p) => p.id === id)!.name
  const rename = async (name: string) => { await page.goto(`/plant/${id}/edit`); await page.getByLabel("Nome della pianta").fill(name); await button(page, "Salva").click(); await page.getByRole("heading", { name }).waitFor() }
  // a photo that does not get through: as long as it waits, every exchange looks at what the copy still has
  await context.route("**/api/photo/*", (r) => r.fulfill({ status: 503, json: { error: "other" } }))
  await cut(context)
  await rename("Uno")
  await page.locator("input[type=file]").setInputFiles(await picture(page)); await page.locator(".photo.large img").waitFor()
  await breakNow(page, "write")
  await rejoin(context)
  await expect.poll(called).toBe("Uno")
  await button(page, "Modifica").click(); await page.getByLabel("Nome della pianta").fill("Due"); await button(page, "Salva").click()
  await expect.poll(called).toBe("Due")
  for (let i = 0; i < 3; i++) { await look(page); await page.waitForTimeout(150) }
  expect(await called()).toBe("Due")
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

test("nothing could be written and the app was closed: what had left does not go again at the next opening", async () => {
  const id = await plant("Cisto"), { page, context } = await fragile(house, "Tullio"), called = async () => (await all()).plant.find((p) => p.id === id)!.name
  await cut(context)
  await page.goto(`/plant/${id}/edit`); await page.getByLabel("Nome della pianta").fill("Cisto bianco"); await button(page, "Salva").click(); await page.getByRole("heading", { name: "Cisto bianco" }).waitFor()
  await expect.poll(async () => (await kept(page)).waiting).toBe(1)
  await breakNow(page, "write"); await breakAt(page, "write")
  await rejoin(context); await noted(page); await expect.poll(called).toBe("Cisto bianco")
  // someone else goes on from there
  await tell(elena, { table: "plant", id, set: { name: "Cisto rosa" } })
  await page.goto("/"); await page.getByText("Cisto rosa", { exact: true }).waitFor(); await look(page)
  expect(await called()).toBe("Cisto rosa")
  // and once it can be written again nothing is left of it
  await breakAt(page, ""); await page.goto("/"); await look(page)
  await expect.poll(async () => (await kept(page)).waiting).toBe(0)
  expect([await called(), await page.evaluate(() => localStorage.getItem("left"))]).toEqual(["Cisto rosa", null])
  await context.close()
})

/** Someone renames a plant without a network, on a phone that keeps it; then `how` its storage fails, and the change leaves. */
async function leaves(p: Page, id: string, name: string, how: "write" | "hang"): Promise<void> {
  await p.goto(`/plant/${id}/edit`); await p.getByLabel("Nome della pianta").waitFor(); await cut(p.context())
  await p.getByLabel("Nome della pianta").fill(name); await button(p, "Salva").click(); await p.getByRole("heading", { name }).waitFor()
  await expect.poll(async () => (await kept(p)).waiting).toBe(1)
  await breakNow(p, how); await rejoin(p.context()); await noted(p); await expect.poll(async () => (await all()).plant.find((x) => x.id === id)!.name).toBe(name)
}
const called = async (id: string) => (await all()).plant.find((p) => p.id === id)!.name

test("the same with a second window, whose storage works: it does not forget what the first one noted", async () => {
  const id = await plant("Issopo"), { page, context } = await fragile(house, "Delia"), other = await context.newPage()
  await other.goto("/"); await other.getByText("Issopo", { exact: true }).waitFor()
  await leaves(page, id, "Issopo uno", "write")
  await look(other); await other.getByText("Issopo uno", { exact: true }).waitFor()
  await tell(elena, { table: "plant", id, set: { name: "Issopo due" } })
  await page.close(); await other.goto("/"); await look(other); await other.getByText("Issopo due", { exact: true }).waitFor()
  await expect.poll(async () => (await kept(other)).waiting).toBe(0)
  expect([await called(id), await other.evaluate(() => localStorage.getItem("left"))]).toEqual(["Issopo due", null])
  await context.close()
}, 40_000)

test("the storage hangs and the app is closed right after a change has left: it does not go again", async () => {
  const id = await plant("Nepeta"), { page, context } = await fragile(house, "Remo")
  await leaves(page, id, "Nepeta uno", "hang")
  await page.waitForTimeout(300); await page.close()
  await tell(elena, { table: "plant", id, set: { name: "Nepeta due" } })
  const again = await context.newPage(); await again.goto("/"); await look(again); await again.getByText("Nepeta due", { exact: true }).waitFor()
  expect(await called(id)).toBe("Nepeta due")
  await context.close()
}, 40_000)

test("a phone whose clock went back: something new is not taken for what has left", async () => {
  const id = await plant("Melissa"), { page, context } = await house.person("Fosca"), then = Date.now() + 3_600_000
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.goto("/"); await page.getByText("Melissa", { exact: true }).waitFor(); await cut(context)
  // the app starts in the same instant as the time before
  await context.addInitScript((then) => { const now = Date.now; Date.now = () => then; addEventListener("DOMContentLoaded", () => { Date.now = now }) }, then)
  await page.evaluate((then) => { localStorage.setItem("left", JSON.stringify([`${then},0`])) }, then)
  await page.goto(`/plant/${id}/edit`); await page.getByLabel("Nome della pianta").fill("Melissa uno"); await button(page, "Salva").click(); await page.getByRole("heading", { name: "Melissa uno" }).waitFor()
  await expect.poll(async () => (await kept(page)).waiting).toBe(1)
  await page.goto("/"); await rejoin(context); await page.goto("/")
  await expect.poll(() => called(id)).toBe("Melissa uno")
  await context.close()
}, 40_000)

test("the language does not change while something is only in memory: the app would start again without it", async () => {
  const id = await plant("Ruta"), { page, context } = await fragile(house, "Vito")
  await page.goto("/settings"); await cut(context); await breakNow(page, "write")
  await page.locator("nav").getByText("Oggi").click(); await button(page, "Annaffiata, Ruta").click()
  await page.locator("nav").getByText("Casa").click(); await page.getByRole("link", { name: "Impostazioni" }).click()
  const choose = async () => { await page.getByRole("combobox", { name: "Lingua" }).selectOption("en") }
  await choose()
  await page.getByRole("alert").getByText("Non chiudere l'app: il telefono non riesce a salvare").waitFor()
  expect([await page.evaluate(() => document.documentElement.lang), await page.getByRole("combobox", { name: "Lingua" }).inputValue()]).toEqual(["it", ""])
  await rejoin(context); await choose()
  await page.getByRole("heading", { name: "Settings" }).waitFor()
  expect((await all()).answer.filter((a) => a.plant === id).map((a) => a.kind)).toEqual(["watered"])
  await context.close()
}, 40_000)

test("the network comes back while a request is still failing: what waits leaves at once, not a minute later", async () => {
  const id = await plant("Erica"), { page, context } = await house.person("Zeno")
  await page.goto("/"); await page.getByText("Erica").waitFor()
  let fail = () => {}, asked = () => {}
  const gone = new Promise<void>((r) => { fail = r }), asking = new Promise<void>((r) => { asked = r })
  await context.route("**/api/sync", async (r) => { asked(); await gone; await r.abort("internetdisconnected") }, { times: 1 })
  await button(page, "Annaffiata, Erica").click(); await asking
  await page.evaluate(() => dispatchEvent(new Event("online"))); fail()
  await expect.poll(async () => (await all()).answer.filter((a) => a.plant === id).length).toBe(1)
  await context.close()
})

test("the storage fails and the app is closed before it could say so: the photo of a problem is still one", async () => {
  const id = await plant("Dracena"); await tell(elena, add("answer", { plant: id, kind: "trouble", note: "webs.crawl.mites", at: Date.now() }))
  const { page, context } = await fragile(house, "Sesto"), photos = async () => ((await all()).answer as { plant: string; kind: string; note?: string | null }[]).filter((a) => a.plant === id && a.kind === "photo").map((a) => a.note)
  await page.goto(`/plant/${id}/help?cure=mites`); const take = page.getByRole("button", { name: /^Scatta/ }); await take.waitFor()
  await cut(context); await breakNow(page, "write")
  const chooser = page.waitForEvent("filechooser"); await take.click(); await (await chooser).setFiles(await picture(page, "#a52")); await page.getByText("Foto del problema").waitFor()
  await page.close(); await rejoin(context)
  const again = await context.newPage(); await again.goto("/")
  await expect.poll(photos, { timeout: 10_000 }).toEqual(["mites"])
  await context.close()
}, 40_000)
