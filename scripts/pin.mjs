// When every device is lost: npm run pin -- <name>   (add --local to try it on this PC's own copy)
import { spawnSync } from "node:child_process"
import { calledSql, newPin, pinSql } from "../server/token.ts"

const args = process.argv.slice(2), where = args.includes("--local") ? "--local" : "--remote", which = Number(args.find((a) => a.startsWith("--which="))?.slice(8) ?? 0), name = args.filter((a) => !a.startsWith("--")).join(" ").trim()
const stop = (why) => { console.error(why); process.exit(1) }
if (!name) stop("Whose PIN? For example: npm run pin -- Elena")

/** The rows of the last statement. */
function ask(sql) {
  const r = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", where, "--json", "--command", sql], { encoding: "utf8" })
  if (r.status) stop(r.stderr || r.stdout)
  return JSON.parse(r.stdout.slice(r.stdout.indexOf("["))).at(-1).results
}
const called = ask(calledSql(name))
if (!called.length) stop(`Nobody is called ${name}.`)
if (called.length > 1 && !called[which - 1]) stop(`More than one is called ${name}:\n\n${called.map((c, i) => `  ${i + 1}. in ${c.families}`).join("\n")}\n\nSay which: npm run pin -- ${name} --which=1`)

const pin = newPin()
ask(await pinSql(called[which - 1]?.id ?? called[0].id, pin, Date.now()))
console.log(`PIN for ${name}: ${pin.slice(0, 3)} ${pin.slice(3)}   (15 minutes, once)`)
