// Everything that has to be right before a commit: types and build side by side, then the tests.
import { spawn } from "node:child_process"

const run = (line) => new Promise((done) => {
  let text = ""
  const p = spawn(line, { shell: true })
  p.stdout.on("data", (d) => (text += d)); p.stderr.on("data", (d) => (text += d))
  p.on("close", (code) => { console.log(`${code ? "FAILED" : "ok"}  ${line}`); if (code) console.log(text); done({ code, text }) })
})
const first = await Promise.all(["vue-tsc -p tsconfig.json", "tsc -p server/tsconfig.json", "tsc -p tsconfig.sw.json", "tsc -p tests/app/tsconfig.json", "tsc -p site/tsconfig.json", "vite build"].map(run))
if (first.some((r) => r.code)) process.exit(1)
const tests = await run("vitest run")
if (!tests.code) console.log(tests.text.split("\n").filter((l) => /Test Files|Tests /.test(l)).join("\n"))
process.exit(tests.code)
