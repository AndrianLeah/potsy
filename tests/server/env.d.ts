import type { D1Migration } from "cloudflare:test"
import type { Env as AppEnv } from "../../server/env.ts"

declare global {
  namespace Cloudflare {
    interface Env extends AppEnv { MIGRATIONS: D1Migration[]; PHOTO_MIGRATIONS: D1Migration[] }
  }
}
