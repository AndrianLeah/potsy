import type { Env } from "./env.ts"

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request)
    if (pathname === "/api/health") return Response.json({ ok: true })
    return Response.json({ error: "unknown" }, { status: 404 })
  },
} satisfies ExportedHandler<Env>
