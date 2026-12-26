// The two keys that sign the reminders. They go straight to Cloudflare, nobody sees them: npm run keys
// Run it once: with new keys every phone must allow reminders again. With --local they go to .dev.vars, for trying on this PC.
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

export async function newKeys(): Promise<{ VAPID_PUBLIC: string; VAPID_PRIVATE: string }> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])
  const raw = Buffer.from(await crypto.subtle.exportKey("raw", pair.publicKey)), { d } = await crypto.subtle.exportKey("jwk", pair.privateKey)
  return { VAPID_PUBLIC: raw.toString("base64url"), VAPID_PRIVATE: d! }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const keys = await newKeys()
  if (process.argv.includes("--local")) {
    const old = existsSync(".dev.vars") ? readFileSync(".dev.vars", "utf8").split(/\r?\n/).filter((l) => l && !l.startsWith("VAPID_")) : []
    writeFileSync(".dev.vars", [...old, ...Object.entries(keys).map(([k, v]) => `${k}=${v}`), ""].join("\n"))
    console.log("The keys are in .dev.vars, for this PC only.")
  } else {
    const r = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "secret", "bulk"], { input: JSON.stringify(keys), stdio: ["pipe", "inherit", "inherit"] })
    process.exit(r.status ?? 1)
  }
}
