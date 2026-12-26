import { expect, test } from "vitest"
import { call } from "./call.ts"

test("the server says it is well", async () => {
  const r = await call("/api/health")
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({ ok: true })
})

test("an unknown call gets a 404 the app can read, not a page", async () => {
  const r = await call("/api/nothing")
  expect(r.status).toBe(404)
  expect(await r.json()).toEqual({ error: "unknown" })
})

test("any other address gives the app", async () => {
  const r = await call("/any/page")
  expect(r.status).toBe(200)
  expect(r.headers.get("content-type")).toContain("text/html")
  expect(await r.text()).toContain('<div id="app">')
})
