import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Exchange } from "../../shared/types.ts"
import { add, button, type House, kept, look, openHouse, picture, sent, tab, tell } from "./house.ts"

const DAY = 86_400_000, ids = { menta: crypto.randomUUID(), basilico: crypto.randomUUID(), timo: crypto.randomUUID() }
let house: House, elena: Page, bruno: Page
beforeAll(async () => {
  house = await openHouse()
  elena = (await house.person("Elena")).page; bruno = (await house.person("Bruno", { kind: "iphone" })).page
  await tell(elena, ...Object.entries(ids).flatMap(([name, id]) => [add("plant", { name: name[0]!.toUpperCase() + name.slice(1), pot: "small" }, id), ...[1, 3, 6].map((d) => add("answer", { plant: id, kind: "watered", at: Date.now() - d * DAY }))]))
  for (const p of [elena, bruno]) await look(p)
}, 60_000)
afterAll(async () => { await house?.close() })

const row = (p: Page, name: string) => p.locator(".row", { hasText: name })
const all = async (p: Page) => ((await (await p.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as Exchange).rows
async function toBin(p: Page, id: string): Promise<void> {
  await p.goto(`/plant/${id}/edit`)
  await button(p, "Togli la pianta").click()
  await button(p, "Togli").click()
  await p.waitForURL("**/plants")
}

test("removed by mistake, a plant waits in the bin, also without a network, and comes back with its history on every phone", async () => {
  const { page, context, errors } = await house.person("Elena")
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  await tab(page, "Piante").click()
  await row(page, "Menta").waitFor()
  expect(await row(page, "Cestino").count()).toBe(0)
  await context.setOffline(true)
  await toBin(page, ids.menta)
  await row(page, "Cestino").getByText("1 pianta").waitFor()
  expect(await row(page, "Menta").count()).toBe(0)
  await row(page, "Cestino").locator("a").click()
  await row(page, "Menta").getByText("Sparisce tra 7 giorni").waitFor()
  await context.setOffline(false)
  await sent(page)
  await tab(bruno, "Piante").click(); await look(bruno)
  await expect.poll(() => row(bruno, "Menta").count()).toBe(0)

  await row(bruno, "Cestino").locator("a").click()
  await button(bruno, "Rimetti").click()
  // it was the only one: nothing more to see here
  await bruno.waitForURL("**/plants")
  await row(bruno, "Menta").waitFor()
  expect(await row(bruno, "Cestino").count()).toBe(0)
  await sent(bruno); await look(page)
  await page.goto(`/plant/${ids.menta}`)
  await expect.poll(() => page.locator(".answers .row, .checks .row, .fact, .row").filter({ hasText: "Annaffiata" }).count()).toBeGreaterThan(0)
  expect((await all(page)).answer.filter((a) => a.plant === ids.menta)).toHaveLength(3)
  expect(errors).toEqual([])
  await context.close()
})

test("emptied, it is gone everywhere, from the phones too; one that arrived meanwhile stays", async () => {
  await elena.goto(`/plant/${ids.basilico}/edit`)
  // the one it had before goes too
  await elena.locator("input[type=file]").setInputFiles(await picture(elena, "#a33")); await elena.locator("img").first().waitFor()
  await button(elena, "Salva").click(); await sent(elena)
  const before = (await all(elena)).plant.find((p) => p.id === ids.basilico)!.photo!
  await elena.goto(`/plant/${ids.basilico}/edit`)
  await elena.locator("input[type=file]").setInputFiles(await picture(elena))
  await elena.locator("img").first().waitFor()
  await button(elena, "Salva").click(); await sent(elena)
  await expect.poll(async () => (await all(elena)).plant.find((p) => p.id === ids.basilico)!.photo).not.toBe(before)
  const photo = (await all(elena)).plant.find((p) => p.id === ids.basilico)!.photo!
  await expect.poll(async () => (await elena.request.get(`/api/photo/${photo}`)).status()).toBe(200)
  const cached = (p: Page, of = photo) => p.evaluate(async (id) => Promise.all(["", "?small"].map(async (q) => (await caches.match(`/api/photo/${id}${q}`)) !== undefined)), of)
  expect(await cached(elena, before)).toEqual([true, true])
  await bruno.goto(`/plant/${ids.basilico}`); await look(bruno)
  await expect.poll(async () => (await cached(bruno))[0]).toBe(true)

  await toBin(elena, ids.basilico); await sent(elena)
  await elena.goto("/bin")
  await button(elena, "Svuota il cestino").click()
  const ask = elena.getByRole("dialog", { name: "Svuotare il cestino?" })
  await ask.getByText("Basilico").waitFor()
  await toBin(bruno, ids.timo); await sent(bruno)
  await button(elena, "Svuota").click()
  await expect.poll(() => ask.count()).toBe(0)
  await row(elena, "Timo").waitFor()
  await expect.poll(() => row(elena, "Basilico").count()).toBe(0)

  const rows = await all(elena)
  expect(rows.plant.find((p) => p.id === ids.basilico)).toMatchObject({ name: "", removed: 1, photo: null })
  expect(rows.answer.some((a) => a.plant === ids.basilico)).toBe(false)
  expect((await elena.request.get(`/api/photo/${photo}`)).status()).toBe(404)
  await look(bruno)
  await expect.poll(async () => cached(elena, before)).toEqual([false, false])
  for (const p of [elena, bruno]) {
    await expect.poll(async () => cached(p)).toEqual([false, false])
    await expect.poll(async () => { const k = await kept(p); return k.answer! + k.pack! * 1000 }).toBe(1000)
    await p.reload(); await p.locator("nav").waitFor()
    expect(await p.evaluate((id) => new Promise((done) => { const o = indexedDB.open("potsy"); o.onsuccess = () => { const g = o.result.transaction("pack").objectStore("pack").getAll(); g.onsuccess = () => { o.result.close(); done((g.result as { plant: string }[][]).flat().filter((a) => a.plant === id).length) } } }), ids.basilico)).toBe(0)
  }
})

test("a young person sees no bin; without a network it cannot be emptied, and says so", async () => {
  const { page: young } = await house.person("Paolo", { role: "young" })
  await tab(young, "Piante").click(); await row(young, "Menta").waitFor()
  expect(await row(young, "Cestino").count()).toBe(0)
  await young.goto("/bin"); await young.waitForURL("**/plants")

  const { page, context } = await house.person("Bruno")
  await page.goto("/bin")
  await button(page, "Svuota il cestino").click()
  await context.setOffline(true)
  await button(page, "Svuota").click()
  await page.getByRole("alert").getByText("Non c'è rete").waitFor()
  await context.setOffline(false)
  await button(page, "Svuota").click()
  await page.waitForURL("**/plants")
  expect((await all(page)).plant.filter((p) => p.removed > 1)).toEqual([])
})
