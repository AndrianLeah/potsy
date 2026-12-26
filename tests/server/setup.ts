import { applyD1Migrations, reset } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, vi } from "vitest"

// Every test starts from an empty home, on a spring evening.
beforeEach(async () => {
  if (env.COPY_KEY || env.COPY_REPO) throw new Error("the real backup is within reach of the tests")
  await reset()
  await Promise.all([applyD1Migrations(env.DB, env.MIGRATIONS), applyD1Migrations(env.PHOTOS, env.PHOTO_MIGRATIONS)])
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-04-13T16:00:00Z") })
})
afterEach(() => { vi.useRealTimers() })
