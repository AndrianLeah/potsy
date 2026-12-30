import { applyD1Migrations, reset } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, vi } from "vitest"
import { learn, listen, unsaid } from "./guard.ts"

/** What the server asked of its databases in this test without saying of which family. */
const loose = new Set<string>()
listen(env.DB, (sql) => { for (const part of unsaid(sql)) loose.add(part) })

// Every test starts from an empty home, on a spring evening.
beforeEach(async () => {
  if (env.COPY_KEY || env.COPY_REPO) throw new Error("the real backup is within reach of the tests")
  await reset()
  await Promise.all([applyD1Migrations(env.DB, env.MIGRATIONS), applyD1Migrations(env.PHOTOS, env.PHOTO_MIGRATIONS)])
  await learn(env.DB, env.PHOTOS)
  loose.clear()
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-04-13T16:00:00Z") })
})
afterEach(() => {
  vi.useRealTimers()
  if (loose.size) throw new Error(`asked without saying of which family (see tests/server/guard.ts):\n${[...loose].join("\n")}`)
})
