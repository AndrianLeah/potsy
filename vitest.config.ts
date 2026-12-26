import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin"
import { defineConfig } from "vitest/config"
import { newKeys } from "./scripts/keys.ts"

export default defineConfig({
  test: {
    maxWorkers: 2,
    projects: [
      {
        plugins: [cloudflareTest(async () => ({
          wrangler: { configPath: "./wrangler.jsonc" },
          miniflare: { bindings: { SETUP_CODE: "a-setup-code-for-the-tests", PLANTNET_KEY: "a-key-for-the-tests", ...(await newKeys()), MIGRATIONS: await readD1Migrations("migrations"), PHOTO_MIGRATIONS: await readD1Migrations("migrations-photos") } },
        }))],
        test: { name: "server", include: ["tests/server/**/*.test.ts"], setupFiles: ["tests/server/setup.ts"] },
      },
      { test: { name: "shared", include: ["tests/shared/**/*.test.ts"] } },
      { test: { name: "app", include: ["tests/app/**/*.test.ts"], testTimeout: 20_000, sequence: { groupOrder: 1 } } },
    ],
  },
})
