import { afterEach, expect, test, vi } from "vitest"
import type { Exchange } from "../../shared/types.ts"
import { call } from "./call.ts"
import { home, person, post } from "./people.ts"

afterEach(() => { vi.restoreAllMocks() })
const put = (cookie: string, hardness: unknown) => call("/api/water", { method: "PUT", body: JSON.stringify({ hardness }), headers: { cookie } })
const sync = async (cookie: string, since = 0) => (await post("/api/sync", { since, changes: [] }, cookie)).json<Exchange>()

test("the hardness of the tap water reaches the other phones, and can be taken away", async () => {
  const elena = await home(), bruno = await person(elena), { rev } = await sync(bruno)
  expect((await put(elena, 32.14)).status).toBe(200)
  const news = await sync(bruno, rev)
  expect(news.rows.home).toMatchObject([{ hardness: 32.1 }])
  expect((await put(elena, null)).status).toBe(200)
  expect((await sync(bruno, news.rev)).rows.home).toMatchObject([{ hardness: null }])
})

test("only an adult writes it, and only what water can be", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young")
  expect((await put(paolo, 30)).status).toBe(403)
  expect((await put("", 30)).status).toBe(401)
  for (const wrong of [900, -1, "30", undefined, {}]) { const r = await put(elena, wrong); expect([r.status, await r.json()], String(wrong)).toEqual([400, { error: "hardness" }]) }
  expect((await sync(elena)).rows.home).toMatchObject([{ hardness: null }])
  expect((await put(elena, 0)).status).toBe(200)
  expect((await sync(elena)).rows.home).toMatchObject([{ hardness: 0 }])
})
