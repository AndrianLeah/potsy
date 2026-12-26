// What is due: worked out on each phone, the same on all, and told to the server for the reminders.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Exchange, Plant } from "../../shared/types.ts"
import { add, button, type House, look, openHouse, sent, tell, town } from "./house.ts"

let house: House, elena: Page, bruno: Page
const DAY = 86_400_000, ago = (days: number) => Date.now() - days * DAY
const ids: Record<string, string> = {}
const plant = (name: string, more: object = {}) => add("plant", { name, pot: "medium", ...more }, (ids[name] = crypto.randomUUID()))
const answer = (name: string, kind: string, at: number) => add("answer", { plant: ids[name], kind, at })
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page; bruno = (await house.person("Bruno", { kind: "iphone" })).page
  await town(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

const asks = async () => Object.fromEntries(((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as Exchange).rows.plant.map((p: Plant) => [p.name, p.ask]))
/** Changes this phone sends from now on. */
function listen(p: Page): object[] {
  const out: object[] = []
  p.on("request", (r) => { if (r.url().endsWith("/api/sync")) out.push(...(r.postDataJSON() as { changes: object[] }).changes) })
  return out
}

test("after an answer the server knows when to ask next; the other phone agrees and stays quiet", async () => {
  await tell(elena, plant("Pilea", { type: "tropical" }), plant("Aloe", { type: "succulent" }), plant("Mai annaffiata"))
  await tell(elena, answer("Pilea", "watered", ago(3)))
  await look(elena)
  await expect.poll(async () => (await asks()).Pilea).toBeGreaterThan(3)
  expect(await asks()).toMatchObject({ Aloe: null, "Mai annaffiata": null })
  const before = (await asks()).Pilea!, from = [listen(bruno), listen(elena)]
  await look(bruno); await sent(bruno); await look(elena); await look(bruno)
  expect(from.flat()).toEqual([])
  // found moist after a week, more than once: this pot takes longer
  await elena.goto(`/plant/${ids.Pilea}`)
  await button(elena, "Ancora umida").click()
  await expect.poll(async () => (await asks()).Pilea).toBeGreaterThan(before)
  const now = (await asks()).Pilea
  await look(bruno); await sent(bruno); await look(elena); await look(bruno)
  expect((await asks()).Pilea).toBe(now)
  expect(from[0]).toEqual([])
  expect(from[1]).toHaveLength(2)
})
