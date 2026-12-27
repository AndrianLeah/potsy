import { createScheduledController } from "cloudflare:test"
import { env } from "cloudflare:workers"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import pkg from "../../package.json"
import worker from "../../server/index.ts"
import type { Exchange } from "../../shared/types.ts"
import { home, post } from "./people.ts"

/** What the website says, and how often it was asked. */
let says: () => Response | Promise<Response>, asked: string[]
beforeEach(() => {
  says = () => Response.json({ latest: "98.0.0" }); asked = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (to) => { const url = new Request(to).url; if (!url.startsWith("https://andrianleah.github.io/")) return new Response("", { status: 500 }); asked.push(url); return says() })
})
afterEach(() => { vi.restoreAllMocks() })

async function at(when: string): Promise<void> {
  const scheduledTime = new Date(when)
  vi.setSystemTime(scheduledTime)
  await worker.scheduled(createScheduledController({ scheduledTime, cron: "*/30 * * * *" }), env)
}
const told = async (who: string, since = 0) => (await (await post("/api/sync", { since, changes: [] }, who)).json<Exchange>())

test("without a home nobody asks", async () => {
  await at("2027-04-13T10:00:00Z")
  expect(asked).toEqual([])
})

test("a newer version reaches the phones, once, and is asked for twice a day", async () => {
  const elena = await home({ looks: true })
  await at("2027-04-13T10:00:00Z")
  expect(asked).toEqual(["https://andrianleah.github.io/potsy/version.json"])
  const first = await told(elena)
  expect(first.rows.home[0]!.newest).toBe("98.0.0")
  for (const t of ["10:30", "15:00", "21:30"]) await at(`2027-04-13T${t}:00Z`)
  expect(asked).toHaveLength(1)
  await at("2027-04-13T22:00:00Z")
  expect(asked).toHaveLength(2)
  // the same again is not news: it does not travel to every phone
  expect((await told(elena, first.rev)).rows.home).toEqual([])
  says = () => Response.json({ latest: "98.1.0" })
  await at("2027-04-14T10:00:00Z")
  expect((await told(elena, first.rev)).rows.home[0]!.newest).toBe("98.1.0")
})

test("the version in use, or one before it, is not news", async () => {
  const elena = await home({ looks: true })
  for (const [day, latest] of [[13, pkg.version], [14, "0.0.1"]] as const) {
    says = () => Response.json({ latest })
    await at(`2027-04-${day}T10:00:00Z`)
    expect((await told(elena)).rows.home[0]!.newest, latest).toBeNull()
  }
})

test("after the update the notice goes at the next run, without asking", async () => {
  const elena = await home({ looks: true })
  await at("2027-04-13T10:00:00Z")
  await env.DB.prepare("UPDATE home SET newest = ?").bind(pkg.version).run()
  const { rev } = await told(elena)
  await at("2027-04-13T10:30:00Z")
  expect(asked).toHaveLength(1)
  expect((await told(elena, rev)).rows.home[0]!.newest).toBeNull()
})

test("an answer that is no version changes nothing, and it is left alone for half a day", async () => {
  const elena = await home({ looks: true })
  await at("2027-04-13T10:00:00Z")
  const answers: (typeof says)[] = [() => new Response("", { status: 404 }), () => new Response("<html>"), () => Response.json(null), () => Response.json({ latest: "<b>9" }), () => Response.json({ latest: 99 }), () => Promise.reject(new Error("no network"))]
  for (const [i, answer] of answers.entries()) {
    says = answer
    await at(`2027-04-${14 + i}T10:00:00Z`)
    await at(`2027-04-${14 + i}T10:30:00Z`)
    expect(asked, String(i)).toHaveLength(2 + i)
    expect((await told(elena)).rows.home[0]!.newest, String(i)).toBe("98.0.0")
  }
})
