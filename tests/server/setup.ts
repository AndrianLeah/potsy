import { applyD1Migrations, reset } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, vi } from "vitest"

// Every test starts from an empty home, on a spring evening.
beforeEach(async () => {
  await reset()
  await applyD1Migrations(env.DB, env.MIGRATIONS)
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-04-13T16:00:00Z") })
})
afterEach(() => { vi.useRealTimers() })
