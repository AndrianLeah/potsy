// What happens when phones cannot speak to each other for a while, or say things that cross.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type House, kept, look, openHouse, sent, tell } from "./house.ts"

let house: House, elena: Page
const DAY = 86_400_000, ago = (days: number) => Date.now() - days * DAY
const id = { basilico: crypto.randomUUID(), menta: crypto.randomUUID(), timo: crypto.randomUUID() }
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await tell(elena, ...Object.entries(id).map(([name, key]) => add("plant", { name: name[0]!.toUpperCase() + name.slice(1), pot: "small" }, key)))
  await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

const row = (p: Page, title: string) => p.getByRole("link").filter({ has: p.getByText(title, { exact: true }) })
const more = (p: Page) => button(p, "Mostra di più")
/** What was done and by whom, without the picture that stands before it. */
const checks = async (p: Page) => { if (await more(p).count()) await more(p).click(); return (await p.locator(".checks .fact > b").evaluateAll((all) => all.map((b) => [...b.childNodes].filter((n) => n instanceof Text).map((n) => n.data).join("").trim()))).join("; ") }
/** Everything the server holds. */
const all = async (p: Page) => ((await (await p.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: Record<"plant" | "answer", { id: string; plant: string; name: string; kind: string; removed: number; ask: number | null; still: number | null }[]> }).rows

test("a phone away for three weeks: its answers take their place in time, none lost or doubled", async () => {
  const { page: bruno, context, errors } = await house.person("Bruno", { kind: "iphone" })
  await bruno.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  for (const [days, what] of [[20, "Annaffiata"], [10, "Ancora umida"], [8, "Annaffiata"]] as const) {
    await context.clock.setFixedTime(ago(days))
    await bruno.goto(`/plant/${id.basilico}`)
    await button(bruno, what).click()
    await button(bruno, "Annulla").waitFor()
  }
  await tell(elena, add("answer", { plant: id.basilico, kind: "watered", at: ago(15) }), add("answer", { plant: id.basilico, kind: "moist", at: ago(5) }))

  await context.clock.setFixedTime(Date.now())
  await bruno.goto(`/plant/${id.basilico}`)
  await context.setOffline(false)
  await sent(bruno)
  await look(bruno)
  await look(elena)
  await elena.goto(`/plant/${id.basilico}`)
  for (const p of [bruno, elena]) {
    await p.getByText("Annaffiata 8 giorni fa", { exact: true }).waitFor()
    // three at first, the others for whoever asks
    await expect.poll(() => more(p).count()).toBe(1); expect(await p.locator(".checks .fact").count()).toBe(3)
    await expect.poll(() => checks(p)).toBe("Umida, Elena; Annaffiata, Bruno; Umida, Bruno; Annaffiata, Elena; Annaffiata, Bruno")
  }
  expect((await all(elena)).answer.length).toBe(5)
  expect(errors).toEqual([])
})

test("a plant put in the bin on one phone while the other answers about it: gone from both lists, the answer is kept with it", async () => {
  const { page: marta, context, errors } = await house.person("Marta")
  await context.setOffline(true)
  await row(marta, "Menta").click()
  await button(marta, "Annaffiata").click()
  await elena.goto(`/plant/${id.menta}/edit`)
  await button(elena, "Togli la pianta").click()
  await button(elena, "Togli").click()
  await sent(elena)

  await context.setOffline(false)
  // it was open there: the list comes back
  await marta.waitForURL(`${house.url}/`)
  await expect.poll(() => row(marta, "Menta").count()).toBe(0)
  await sent(marta)
  await look(elena)
  expect(await row(elena, "Menta").count()).toBe(0)
  const rows = await all(elena)
  expect(rows.answer.filter((a) => a.plant === id.menta).map((a) => a.kind)).toEqual(["watered"])
  expect(rows.plant.find((p) => p.id === id.menta)!.removed).toBeGreaterThan(1)
  expect(errors).toEqual([])
})

test("the reply is lost after the server has stored it: one plant, not two", async () => {
  const { page: sara } = await house.person("Sara")
  let lost = 0
  await sara.route("**/api/sync", async (route) => {
    if (!route.request().postData()!.includes("Alloro") || lost) { await route.continue(); return }
    lost++
    await route.fetch()
    await route.abort("connectionreset")
  })
  await sara.goto("/add")
  await sara.getByRole("searchbox").fill("Alloro")
  await button(sara, 'Usa "Alloro"').click()
  await button(sara, "Aggiungi la pianta").click()
  await expect.poll(() => lost).toBe(1)
  expect((await all(elena)).plant.filter((p) => p.name === "Alloro").length).toBe(1)
  await look(sara)
  await sent(sara)
  expect(await row(sara, "Alloro").count()).toBe(1)
  expect((await all(elena)).plant.filter((p) => p.name === "Alloro").length).toBe(1)
})

test("a change made while the phone is speaking to the server stays, here and there", async () => {
  await elena.goto(`/plant/${id.timo}/edit`)
  await tell(elena, { table: "plant", id: id.timo, set: { name: "Timo di Bruno", pot: "large" } })
  let answer = () => {}, arrived = () => {}
  const held = new Promise<void>((go) => { answer = go }), asked = new Promise<void>((go) => { arrived = go })
  await elena.route("**/api/sync", async (route) => { const r = await route.fetch(); arrived(); await held; await route.fulfill({ response: r }) }, { times: 1 })
  await elena.evaluate(() => dispatchEvent(new Event("online")))
  await asked
  await elena.getByLabel("Nome della pianta").fill("Timo limone")
  await button(elena, "Salva").click()
  await elena.getByRole("heading", { name: "Timo limone" }).waitFor()
  answer()
  await sent(elena)
  await look(elena)
  await elena.getByRole("heading", { name: "Timo limone" }).waitFor()
  const there = (await all(elena)).plant.find((p) => p.id === id.timo) as unknown as { name: string; pot: string }
  expect([there.name, there.pot]).toEqual(["Timo limone", "large"])
})

test("hundreds of answers are kept together on the phone, and one taken back afterwards stays taken back", async () => {
  const { page: ugo, context } = await house.person("Ugo"), alloro = crypto.randomUUID(), wrong = crypto.randomUUID()
  const old = Array.from({ length: 398 }, (_, i) => add("answer", { plant: alloro, kind: "moist", at: ago(30 + i) }))
  await tell(elena, add("plant", { name: "Salvia", pot: "small" }, alloro), ...old.slice(0, 199))
  await tell(elena, ...old.slice(199), add("answer", { plant: alloro, kind: "watered", at: ago(1) }, wrong))
  await tell(elena, add("answer", { plant: alloro, kind: "watered", at: ago(6) }))
  await look(ugo)
  await expect.poll(async () => { const k = await kept(ugo); return [k.pack! > 0, k.answer] }).toEqual([true, 0])
  await tell(elena, { table: "answer", id: wrong, set: { undone: 1 } })
  await look(ugo)
  await expect.poll(async () => (await kept(ugo)).answer).toBe(1)
  await ugo.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await ugo.goto(`/plant/${alloro}`)
  await ugo.getByText("Annaffiata 6 giorni fa", { exact: true }).waitFor()
  // the next ones go on top, and nothing is left behind when Ugo leaves
  await button(ugo, "Annaffiata").click()
  await context.setOffline(false)
  await sent(ugo)
  await ugo.goto("/settings")
  await button(ugo, "Esci").click()
  await ugo.waitForURL("**/enter")
  expect(await kept(ugo)).toMatchObject({ pack: 0, answer: 0, plant: 0, waiting: 0 })
})

const asks = async () => Object.fromEntries((await all(elena)).plant.map((p) => [p.name, p.ask]))
/** The changes this phone sends from now on. */
function listen(p: Page): object[] {
  const out: object[] = []
  p.on("request", (r) => { if (r.url().endsWith("/api/sync")) out.push(...(r.postDataJSON() as { changes: object[] }).changes) })
  return out
}

test("what another phone has just added opens from its address, also when this one has not heard of it yet", async () => {
  const cedro = crypto.randomUUID(), veranda = crypto.randomUUID()
  await sent(elena)
  await tell(elena, add("place", { name: "Veranda", kind: "balcony", position: 9 }, veranda), add("plant", { name: "Cedro", pot: "medium", place: veranda }, cedro))
  await elena.goto(`/plant/${cedro}`)
  await elena.getByRole("heading", { name: "Cedro" }).waitFor()
  const olivo = crypto.randomUUID()
  await tell(elena, add("plant", { name: "Olivo", pot: "medium" }, olivo))
  await elena.goto(`/plant/${olivo}/help`)
  await elena.waitForTimeout(500)
  expect(new URL(elena.url()).pathname).toBe(`/plant/${olivo}/help`)
  // what is really not there still leads back to the list
  await elena.goto(`/plant/${crypto.randomUUID()}`)
  await elena.waitForURL("**/plants")
  await elena.goto(`/place/${crypto.randomUUID()}`)
  await elena.waitForURL("**/home")
})

test("the same answer given, taken back and given again: the server follows every time", async () => {
  const mirto = crypto.randomUUID(), of = async () => { const p = (await all(elena)).plant.find((x) => x.id === mirto)!; return [p.ask, p.still] }
  await tell(elena, add("plant", { name: "Mirto", pot: "medium", type: "mediterranean" }, mirto), add("answer", { plant: mirto, kind: "watered", at: ago(9) })); await look(elena)
  await elena.goto(`/plant/${mirto}`)
  await expect.poll(of).toEqual([expect.any(Number), null])
  const before = await of()
  for (const kind of ["Ancora umida", "Annaffiata"]) {
    await button(elena, kind).click()
    await expect.poll(of).not.toEqual(before)
    const after = await of()
    await button(elena, "Annulla").click()
    await expect.poll(of).toEqual(before)
    await button(elena, kind).click()
    await expect.poll(async () => (await of()).map((n) => n && Math.round(n * 5))).toEqual(after.map((n) => n && Math.round(n * 5)))
    await button(elena, "Annulla").click()
    await expect.poll(of).toEqual(before)
  }
})

test("after an answer the server knows when to ask next; the other phone agrees and stays quiet", async () => {
  const pilea = crypto.randomUUID(), { page: bruno } = await house.person("Bruno", { kind: "iphone" })
  await tell(elena, add("plant", { name: "Pilea", pot: "medium", type: "tropical" }, pilea), add("plant", { name: "Aloe", pot: "medium" }), add("answer", { plant: pilea, kind: "watered", at: ago(3) }))
  await look(elena)
  await expect.poll(async () => (await asks()).Pilea).toBeGreaterThan(3)
  expect((await asks()).Aloe).toBeNull()
  const before = (await asks()).Pilea!, from = [listen(bruno), listen(elena)]
  await look(bruno); await sent(bruno); await look(elena); await look(bruno)
  expect(from.flat()).toEqual([])
  // found moist after a week, more than once: this pot takes longer
  await elena.goto(`/plant/${pilea}`)
  await button(elena, "Ancora umida").click()
  const still = async () => (await all(elena)).plant.find((p) => p.id === pilea)!.still ?? 0
  await expect.poll(still).toBeGreaterThan(before)
  const now = await still()
  await look(bruno); await sent(bruno); await look(elena); await look(bruno)
  expect(await still()).toBe(now)
  expect(from[0]).toEqual([])
  expect(from[1]).toHaveLength(2)
})

test("two people water the same plant, one without a network until the evening: one watering, both in the history, the same day on both phones", async () => {
  const felce = crypto.randomUUID(), { page: nora, context } = await house.person("Nora", { kind: "iphone" })
  await tell(elena, add("plant", { name: "Felce", pot: "medium", type: "tropical" }, felce), ...[21, 14, 7].map((d) => add("answer", { plant: felce, kind: "watered", at: ago(d) })))
  await look(nora); await look(elena)
  await nora.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await context.clock.setFixedTime(Date.now() - 5 * 3_600_000)
  await nora.goto(`/plant/${felce}`)
  await button(nora, "Annaffiata").click()
  await elena.goto(`/plant/${felce}`)
  await button(elena, "Annaffiata").click()
  await sent(elena)
  await context.clock.setFixedTime(Date.now())
  await context.setOffline(false)
  await sent(nora); await look(elena); await look(nora)
  const says = (p: Page) => p.locator(".when p").textContent()
  for (const p of [nora, elena]) {
    await p.goto(`/plant/${felce}`)
    await expect.poll(() => checks(p)).toMatch(/^Annaffiata, (Elena; Annaffiata, Nora|Nora; Annaffiata, Elena); Annaffiata, Elena; /)
    await button(p, "Perché quel giorno?").click()
    // three intervals, not four
    await p.getByText(/^Ho imparato da 3 annaffiature\./).waitFor()
    await button(p, "Chiudi").click()
  }
  expect(await says(nora)).toBe(await says(elena))
  await context.close()
})

test("a phone whose clock is a day ahead: its answer is of the moment the server got it", async () => {
  const edera = crypto.randomUUID(), { page: ivo, context } = await house.person("Ivo")
  await tell(elena, add("plant", { name: "Edera", pot: "small" }, edera)); await look(ivo)
  await context.clock.setFixedTime(Date.now() + 86_400_000)
  await ivo.goto(`/plant/${edera}`)
  await button(ivo, "Annaffiata").click()
  await sent(ivo)
  const [a] = (await all(elena)).answer.filter((x) => x.plant === edera) as unknown as { at: number }[]
  expect(Math.abs(a!.at - Date.now())).toBeLessThan(30_000)
  await look(elena)
  await elena.goto(`/plant/${edera}`)
  await elena.getByText("Annaffiata oggi", { exact: true }).waitFor()
  await context.close()
})
