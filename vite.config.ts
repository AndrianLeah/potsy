import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import vue from "@vitejs/plugin-vue"
import { defineConfig, type Plugin } from "vite"

/** Builds src/sw.ts and tells it which files to keep on the phone. */
function offline(): Plugin {
  return {
    name: "offline", apply: "build", enforce: "post",
    buildStart() { this.emitFile({ type: "chunk", id: resolve("src/sw.ts"), fileName: "sw.js" }) },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const sw = bundle["sw.js"]
        if (sw?.type !== "chunk") throw new Error("sw.js is missing")
        const mark = createHash("sha256").update(sw.code), files = ["/"]
        for (const [name, f] of Object.entries(bundle)) if (f !== sw) { mark.update(name).update(f.type === "chunk" ? f.code : f.source); if (name !== "index.html") files.push(`/${name}`) }
        for (const f of readdirSync("public", { recursive: true, withFileTypes: true })) {
          if (!f.isFile() || f.name.startsWith("_")) continue
          const path = join(f.parentPath, f.name); mark.update(readFileSync(path)); files.push(`/${path.replaceAll("\\", "/").replace("public/", "")}`)
        }
        sw.code = sw.code.replace("__FILES__", JSON.stringify(files)).replace("__VERSION__", JSON.stringify(mark.digest("hex").slice(0, 12)))
      },
    },
  }
}

export default defineConfig({ plugins: [vue(), offline()], build: { target: "es2022", assetsInlineLimit: 0 } })
