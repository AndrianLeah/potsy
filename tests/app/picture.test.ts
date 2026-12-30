// The picture of a person, wherever they are named.
import type { Locator, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, cut, type House, look, openHouse, picture, rejoin, tell } from "./house.ts"

let house: House, elena: Page, bruno: Page
beforeAll(async () => {
  house = await openHouse()
  elena = (await house.person("Elena")).page; bruno = (await house.person("Bruno", { kind: "iphone" })).page
  await house.person("Marta")
}, 60_000)
afterAll(async () => { await house?.close() })

/** As another phone of theirs would. */
async function draw(p: Page, name: string | null): Promise<void> { expect((await p.request.put("/api/picture", { data: { picture: name } })).status()).toBe(200) }
async function photo(p: Page, colour: string): Promise<string> {
  const id = crypto.randomUUID()
  expect((await p.request.put(`/api/portrait/${id}`, { multipart: { photo: await picture(p, colour) } })).status()).toBe(200)
  return id
}
/** What a circle shows: the colour in the middle of a photo, the name of a drawing, or a letter. */
const shows = (where: Locator) => where.locator(".avatar").first().evaluate(async (e) => {
  const img = e.querySelector("img")
  if (!img) return e.querySelector<SVGElement>("svg")?.dataset.drawing ?? e.textContent
  await img.decode()
  const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  pen.drawImage(img, img.naturalWidth / 2, img.naturalHeight / 2, 1, 1, 0, 0, 1, 1)
  return `#${[...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => Math.round(v / 17).toString(16)).join("")}`
})
const row = (p: Page, name: string) => p.locator(".row", { has: p.getByText(name, { exact: true }) })
const open = async (p: Page, path = "/family") => { await p.goto(path); await p.locator("h1").waitFor(); await look(p) }

test("in the family everyone has their picture: a photo, a drawing, or the first letter; an invitation has the letter", async () => {
  await photo(elena, "#c33"); await draw(bruno, "frog")
  await elena.request.post("/api/invite", { data: { name: "Nora", role: "adult" } })
  await open(elena)
  await row(elena, "Nora").waitFor()
  await expect.poll(() => Promise.all(["Elena", "Bruno", "Marta", "Nora"].map((n) => shows(row(elena, n))))).toEqual(["#c33", "frog", "M", "N"])
  for (const n of ["Elena", "Bruno", "Marta"]) expect(await row(elena, n).locator(".avatar").boundingBox()).toMatchObject({ width: 36, height: 36 })
})

test("it is large on the page of that person, and small beside what they did to a plant", async () => {
  const plant = crypto.randomUUID()
  await tell(bruno, add("plant", { name: "Basilico", pot: "small" }, plant), add("answer", { plant, kind: "watered", at: Date.now() - 86_400_000 }))
  await tell(elena, add("answer", { plant, kind: "moist", at: Date.now() - 1000 }))
  await open(elena); await row(elena, "Bruno").getByRole("link").click()
  await elena.getByRole("heading", { name: "Bruno" }).waitFor()
  expect(await shows(elena.locator(".page"))).toBe("frog")
  expect(await elena.locator(".page .avatar").boundingBox()).toMatchObject({ width: 80, height: 80 })
  await open(elena, `/plant/${plant}`)
  const checks = elena.locator(".checks .fact")
  await expect.poll(async () => [await shows(checks.nth(0)), await shows(checks.nth(1))]).toEqual(["#c33", "frog"])
  expect(await checks.nth(0).locator(".avatar").boundingBox()).toMatchObject({ width: 20, height: 20 })
  // for who listens, the name says it already
  expect(await checks.nth(1).locator(".avatar").getAttribute("aria-hidden")).toBe("true")
})

test("someone who did many things to a plant is one photo to ask for", async () => {
  const plant = crypto.randomUUID(), one = await photo(elena, "#c33"), { page, context } = await house.person("Bruno", { kind: "iphone" })
  await tell(elena, add("plant", { name: "Menta", pot: "small" }, plant), ...[1, 2, 3].map((n) => add("answer", { plant, kind: "watered", at: Date.now() - n * 86_400_000 })))
  await look(page)
  let asked = 0
  await context.route(`**/api/portrait/${one}`, (r) => { asked++; return r.continue() })
  await page.goto(`/plant/${plant}`)
  const checks = page.locator(".checks .fact")
  await expect.poll(async () => Promise.all([0, 1, 2].map((n) => shows(checks.nth(n))))).toEqual(["#c33", "#c33", "#c33"])
  await look(page); await page.waitForTimeout(300)
  expect(asked).toBe(1)
  await context.close()
})

/** The photos of people this phone keeps. */
const kept = (p: Page) => p.evaluate(async () => (await (await caches.open("photos")).keys()).map((r) => new URL(r.url).pathname).filter((path) => path.startsWith("/api/portrait/")))

test("a change is seen by the others when they look again, and the photo of before leaves their phone", async () => {
  const one = await photo(elena, "#33c")
  await open(bruno)
  await expect.poll(() => shows(row(bruno, "Elena"))).toBe("#33c")
  await expect.poll(() => kept(bruno)).toEqual([`/api/portrait/${one}`])
  const two = await photo(elena, "#3a3")
  await look(bruno)
  await expect.poll(() => shows(row(bruno, "Elena"))).toBe("#3a3")
  await expect.poll(() => kept(bruno)).toEqual([`/api/portrait/${two}`])
  await draw(elena, "bee"); await look(bruno)
  await expect.poll(() => shows(row(bruno, "Elena"))).toBe("bee")
  await expect.poll(() => kept(bruno)).toEqual([])
})

test("without a network it is still there; one never seen is the letter, and comes when the network does", async () => {
  const { page, context, errors } = await house.person("Bruno", { kind: "iphone" })
  await photo(elena, "#c3c")
  await open(page); await expect.poll(() => shows(row(page, "Elena"))).toBe("#c3c")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await cut(context); await page.goto("/family")
  await expect.poll(() => shows(row(page, "Elena"))).toBe("#c3c")
  // the row arrives and the network goes before the photo does
  await rejoin(context); await context.route("**/api/portrait/**", (r) => r.abort())
  await photo(elena, "#cc3"); await look(page)
  await expect.poll(() => shows(row(page, "Elena"))).toBe("E")
  await context.unroute("**/api/portrait/**"); await look(page)
  await expect.poll(() => shows(row(page, "Elena"))).toBe("#cc3")
  expect(errors.filter((e) => !e.includes("ERR_FAILED"))).toEqual([])
  await context.close()
})

test("a phone that has rows of before there were pictures shows the letters", async () => {
  const { page, context, errors } = await house.person("Bruno", { kind: "iphone" })
  await open(page); await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await cut(context)
  await page.evaluate(() => new Promise<void>((done) => {
    const asked = indexedDB.open("potsy")
    asked.onsuccess = () => {
      const db = asked.result, at = db.transaction("member", "readwrite"), all = at.objectStore("member"), rows = all.getAll()
      rows.onsuccess = () => { for (const r of rows.result as Record<string, unknown>[]) { delete r.picture; all.put(r) } }
      at.oncomplete = () => { db.close(); done() }
    }
  }))
  await page.goto("/family")
  await expect.poll(() => Promise.all(["Elena", "Bruno", "Marta"].map((n) => shows(row(page, n))))).toEqual(["E", "B", "M"])
  expect(errors).toEqual([])
  await context.close()
})

/** Their own page, with the sheet of the pictures open. */
async function choosing(p: Page): Promise<Locator> {
  await open(p, `/family/${await p.evaluate(() => (JSON.parse(localStorage.getItem("me")!) as { id: string }).id)}`)
  await button(p, "Cambia immagine").click()
  await p.getByRole("heading", { name: "La tua immagine" }).waitFor()
  return p.locator("dialog")
}
const large = (p: Page) => shows(p.locator(".page").first())

test("one tap on a drawing and it is theirs, for the others too; the letter comes back as easily", async () => {
  let sheet = await choosing(elena)
  expect(await sheet.locator("[data-drawing]").count()).toBe(20)
  await sheet.getByRole("button", { name: "Rana", exact: true }).click()
  await sheet.waitFor({ state: "detached" })
  expect(await large(elena)).toBe("frog")
  await open(bruno); expect(await shows(row(bruno, "Elena"))).toBe("frog")
  sheet = await choosing(elena)
  expect(await sheet.locator("[aria-pressed=true]").evaluateAll((all) => all.map((e) => e.getAttribute("aria-label")))).toEqual(["Rana"])
  await sheet.getByRole("button", { name: "Solo la lettera" }).click()
  await sheet.waitFor({ state: "detached" })
  expect(await large(elena)).toBe("E")
  sheet = await choosing(elena)
  expect(await sheet.locator("[aria-pressed=true]").count()).toBe(0)
  expect(await sheet.getByRole("button", { name: "Solo la lettera" }).count()).toBe(0)
})

test("each one changes only their own: an adult not that of the others, a young person theirs", async () => {
  await open(elena); await row(elena, "Bruno").getByRole("link").click()
  await button(elena, "PIN per Bruno").waitFor()
  expect(await button(elena, "Cambia immagine").count()).toBe(0)
  const { page, context } = await house.person("Paolo", { role: "young" }), sheet = await choosing(page)
  await sheet.getByRole("button", { name: "Chiocciola", exact: true }).click()
  await sheet.waitFor({ state: "detached" })
  expect(await large(page)).toBe("snail")
  await context.close()
})

test("without a network the sheet stays and says so, and nothing has changed", async () => {
  const { page, context } = await house.person("Bruno", { kind: "iphone" })
  await draw(page, "bee")
  const sheet = await choosing(page)
  await cut(context)
  await sheet.getByRole("button", { name: "Zucca", exact: true }).click()
  await sheet.getByRole("alert").getByText("Non c'è rete. Riprova quando torna.").waitFor()
  expect(await large(page)).toBe("bee")
  await rejoin(context)
  await sheet.getByRole("button", { name: "Zucca", exact: true }).click()
  await sheet.waitFor({ state: "detached" })
  expect(await large(page)).toBe("pumpkin")
  await context.close()
})
