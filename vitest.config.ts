import { cloudflareTest } from "@cloudflare/vitest-plugin"
import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    maxWorkers: 2,
    projects: [
      {
        plugins: [cloudflareTest({
          wrangler: { configPath: "./wrangler.jsonc" },
          miniflare: { bindings: { SETUP_CODE: "a-setup-code-for-the-tests" } },
        })],
        test: { name: "server", include: ["tests/server/**/*.test.ts"] },
      },
    ],
  },
})
