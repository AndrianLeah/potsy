import { env } from "cloudflare:workers"
import { expect, test } from "vitest"
import { home, post } from "./people.ts"

const device = "3f0c9a52-7d0e-4a53-9b0e-2f0b4a1c6d11", system = "iOS 18.5"
const rows = async () => (await env.DB.prepare('SELECT device, system, "check", outcome FROM trial ORDER BY "check"').all()).results

test("a result is stored once for each device and check, the last one stays", async () => {
  const elena = await home()
  expect((await post("/api/trial", { device, system, checks: { icon: "yes", camera: "upright 190 KB 1600x1200" } }, elena)).status).toBe(200)
  await post("/api/trial", { device, system: "iOS 18.6", checks: { icon: "yes", "reminder-1": "2027-04-13T16:30:05Z shown 3s tapped 240s" } }, elena)
  expect(await rows()).toEqual([
    { device, system, check: "camera", outcome: "upright 190 KB 1600x1200" },
    { device, system: "iOS 18.6", check: "icon", outcome: "yes" },
    { device, system: "iOS 18.6", check: "reminder-1", outcome: "2027-04-13T16:30:05Z shown 3s tapped 240s" },
  ])
})

test("nothing else gets in: no other fields, no other checks, no free text", async () => {
  const elena = await home(), good = { device, system, checks: { icon: "yes" } }
  for (const wrong of [
    { ...good, name: "Elena" }, { ...good, checks: { name: "Elena" } }, { ...good, checks: { icon: "yes", photo: "x" } }, { ...good, checks: { icon: "x".repeat(61) } }, { ...good, checks: { icon: "<b>" } },
    { ...good, checks: { icon: 1 } }, { ...good, checks: null }, { ...good, checks: {} }, { ...good, device: "Elena's phone" }, { ...good, system: "" }, {},
  ]) expect((await post("/api/trial", wrong, elena)).status, JSON.stringify(wrong)).toBe(400)
  expect((await post("/api/trial", good)).status).toBe(401)
  expect(await rows()).toEqual([])
})
