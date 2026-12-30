import { who } from "./auth.ts"
import { tidy } from "./bin.ts"
import { talk } from "./clock.ts"
import { copy } from "./copy.ts"
import type { Env } from "./env.ts"
import { Refused } from "./http.ts"
import { clear } from "./leave.ts"
import { routes } from "./routes.ts"
import { look } from "./version.ts"
import { refresh } from "./weather.ts"

async function answer(request: Request, env: Env, url: URL): Promise<Response> {
  const line = `${request.method} ${url.pathname}`, cut = line.lastIndexOf("/") + 1
  const handler = routes[line] ?? routes[line.slice(0, cut)]
  if (!handler) return Response.json({ error: "unknown" }, { status: 404 })
  const origin = request.headers.get("origin")
  if (request.method !== "GET" && origin && origin !== url.origin) return Response.json({ error: "elsewhere" }, { status: 403 })

  try {
    const { renewed, ...asking } = await who(request, env)
    const response = await handler({ request, env, url, ...asking }, line.slice(cut))
    if (renewed && !response.headers.has("set-cookie")) response.headers.append("set-cookie", renewed)
    return response
  } catch (e) {
    if (e instanceof Refused) return Response.json({ error: e.code, who: e.who }, { status: e.status })
    // the free plan of Cloudflare counts rows by the day, and starts again at midnight UTC
    if (/free tier daily row (read|write) limit/.test(String(e))) return Response.json({ error: "limit" }, { status: 503 })
    throw e
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request)
    const response = await answer(request, env, url)
    response.headers.set("cache-control", "no-store")
    return response
  },
  async scheduled(event, env) {
    await refresh(env, event.scheduledTime)
    await talk(env, event.scheduledTime)
    await tidy(env, event.scheduledTime)
    await clear(env, event.scheduledTime)
    await copy(env, event.scheduledTime)
    await look(env, event.scheduledTime)
  },
} satisfies ExportedHandler<Env>
