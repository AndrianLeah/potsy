// When every device is lost: npm run pin -- <name>   (add --local to try it on this PC's own copy)
import { spawnSync } from "node:child_process"
import { newPin, pinSql } from "../server/token.ts"

const args = process.argv.slice(2), where = args.includes("--local") ? "--local" : "--remote", name = args.filter((a) => a !== "--local").join(" ").trim()
if (!name) { console.error("Whose PIN? For example: npm run pin -- Elena"); process.exit(1) }

const pin = newPin(), sql = `${await pinSql(name, pin, Date.now())} SELECT count(*) AS made FROM pin WHERE expires > ${Date.now()} AND used IS NULL AND person IN (SELECT id FROM member WHERE name = '${name.replaceAll("'", "''")}' COLLATE NOCASE);`
const r = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", where, "--json", "--command", sql], { encoding: "utf8" })
if (r.status) { console.error(r.stderr || r.stdout); process.exit(1) }
const made = JSON.parse(r.stdout.slice(r.stdout.indexOf("["))).at(-1).results[0].made
if (!made) { console.error(`Nobody at home is called ${name}.`); process.exit(1) }
console.log(`PIN for ${name}: ${pin.slice(0, 3)} ${pin.slice(3)}   (15 minutes, once)`)
