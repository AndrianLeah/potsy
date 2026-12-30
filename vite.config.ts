import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { gunzipSync } from "node:zlib"
import vue from "@vitejs/plugin-vue"
import { defineConfig, type Plugin } from "vite"
import { brief } from "./catalogue/brief.ts"
import { cut, families, familyOfEach, words } from "./catalogue/parts.ts"
import { COMMON } from "./shared/common.ts"
import { version } from "./package.json"

/** Almost every plant, and whose word our values are, in small files that the app fetches while searching or when asked. They are not kept on the phone with the app. */
function species(): Plugin {
  const [list, names] = ["species", "names"].map((f) => readFileSync(`catalogue/${f}.txt.gz`)) as [Buffer, Buffer]
  const kew = gunzipSync(list).toString(), parts = cut(kew), kin = families(kew), spoken = [...words(gunzipSync(names).toString())], from = brief(readFileSync("catalogue/sources.tsv", "utf8")), mark = createHash("sha256")
  // of the finished files, so that another way to cut them has another address too
  for (const text of [...parts.map((p) => p.text), kin, ...spoken.flat(), from]) mark.update(text).update("\0")
  const at = `species/${mark.digest("hex").slice(0, 12)}`
  return {
    name: "species",
    config: () => ({ define: { __SPECIES__: JSON.stringify({ at: `/${at}`, first: parts.map((p) => p.first), kin: familyOfEach(kew, Object.keys(COMMON)) }) } }),
    generateBundle() {
      parts.forEach((p, i) => { this.emitFile({ type: "asset", fileName: `${at}/${i}.txt`, source: p.text }) })
      this.emitFile({ type: "asset", fileName: `${at}/families.txt`, source: kin })
      this.emitFile({ type: "asset", fileName: `${at}/sources.txt`, source: from })
      for (const [lang, text] of spoken) this.emitFile({ type: "asset", fileName: `${at}/names-${lang}.txt`, source: text })
    },
  }
}

/** Builds src/sw.ts and tells it which files to keep on the phone. */
function offline(): Plugin {
  let folder = ""
  return {
    name: "offline", apply: "build", enforce: "post",
    configResolved(c) { folder = c.publicDir },
    buildStart() { this.emitFile({ type: "chunk", id: resolve("src/sw.ts"), fileName: "sw.js" }) },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const sw = bundle["sw.js"]
        if (sw?.type !== "chunk") throw new Error("sw.js is missing")
        // a browser does not start it with an import, and the app would no longer open without a network
        if (sw.imports.length) throw new Error(`sw.js has to be one file: what it shares with the app went to ${sw.imports.join(", ")}`)
        const mark = createHash("sha256").update(sw.code), files = ["/"]
        for (const [name, f] of Object.entries(bundle)) if (f !== sw && !name.startsWith("species/")) { mark.update(name).update(f.type === "chunk" ? f.code : f.source); if (name !== "index.html") files.push(`/${name}`) }
        for (const f of readdirSync(folder, { recursive: true, withFileTypes: true })) {
          if (!f.isFile()) continue
          const path = join(f.parentPath, f.name); mark.update(readFileSync(path))
          // _headers is not a file of the app, but the phone keeps each file with its headers: a change there is a new version
          if (!f.name.startsWith("_")) files.push(`/${relative(folder, path).replaceAll("\\", "/")}`)
        }
        sw.code = sw.code.replace("__FILES__", JSON.stringify(files)).replace("__VERSION__", JSON.stringify(mark.digest("hex").slice(0, 12)))
      },
    },
  }
}

export default defineConfig({ define: { __MINE__: JSON.stringify(version) }, plugins: [vue(), species(), offline()], build: { target: "es2022", assetsInlineLimit: 0 } })
