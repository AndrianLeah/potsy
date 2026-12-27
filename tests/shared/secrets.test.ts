import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { expect, test } from "vitest"

// Whoever forks Potsy, and whoever reads it, gets every file that Git keeps: no key may be in any of them.
const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8" }).split("\n").filter(Boolean)
/** What Git keeps, and what it would take in with the next `git add`. */
const FILES = [...new Set([...git("ls-files"), ...git("ls-files", "--others", "--exclude-standard")])].filter((f) => existsSync(f))
/** How the keys of the services that somebody could use here begin. */
const KEYS = [/\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{40,}/, /\b2b10[A-Za-z0-9./]{18,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bAIza[\w-]{35}/, /\bsk-[\w-]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY/, /"d"\s*:\s*"[\w-]{40,}"/, /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}/, /\bv1\.0-[a-f0-9]{20,}-[a-f0-9]{100,}/, /"(account_id|database_id)"\s*:/]
/** The first of them in a text, without telling it: a failed test is copied and sent around. */
export const found = (text: string, mine: string[] = []): string | undefined => { const own = mine.findIndex((v) => text.includes(v)); return own >= 0 ? `a value of .dev.vars, number ${own + 1}` : KEYS.find((k) => k.test(text))?.source }

test("a key is noticed, also one of no known kind that is in .dev.vars", () => {
  for (const key of [`ghp_${"a1".repeat(18)}`, `github_pat_${"a1_".repeat(20)}`, `2b10${"aB3".repeat(8)}`, `-----BEGIN ${"PRIVATE"} KEY-----`, `{ "d": "${"x9".repeat(22)}" }`, `"database_${"id"}": "0"`]) expect(found(`before ${key} after`)).toBeTruthy()
  expect(found("a secret-of-mine here", ["secret-of-mine"])).toBe("a value of .dev.vars, number 1")
  expect(found("COPY_KEY=github_pat_…, PLANTNET_KEY=…")).toBeUndefined()
})

test("no file that Git keeps holds a key", () => {
  const mine = !existsSync(".dev.vars") ? [] : readFileSync(".dev.vars", "utf8").split("\n").map((l) => l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")).filter((v) => v.length > 7)
  expect(FILES.length).toBeGreaterThan(200)
  expect(FILES.filter((f) => !f.endsWith(".woff2")).flatMap((f) => { const what = found(readFileSync(f, "utf8"), mine); return what ? [`${f}: ${what}`] : [] })).toEqual([])
})

test("the files that hold keys are ones Git leaves out", () => {
  for (const f of [".dev.vars", ".env", ".dev.vars.potsy-try", ".wrangler/state"]) expect(() => execFileSync("git", ["check-ignore", "-q", f]), f).not.toThrow()
  // the example has the names alone
  expect(() => execFileSync("git", ["check-ignore", "-q", ".dev.vars.example"])).toThrow()
})
