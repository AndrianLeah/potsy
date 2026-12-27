import { authRoutes, who } from "./auth.ts"
import { clockRoutes, remind, warn } from "./clock.ts"
import { binRoutes, tidy } from "./bin.ts"
import { copy, copyRoutes } from "./copy.ts"
import type { Env } from "./env.ts"
import { familyRoutes } from "./family.ts"
import { type Handler, Refused } from "./http.ts"
import { passkeyRoutes } from "./passkey.ts"
import { photoRoutes } from "./photos.ts"
import { pinRoutes } from "./pin.ts"
import { pushRoutes } from "./push.ts"
import { recogniseRoutes } from "./recognise.ts"
import { syncRoutes } from "./sync.ts"
import { look } from "./version.ts"
import { refresh, weatherRoutes } from "./weather.ts"

/** A route that ends with "/" takes the rest of the address. */
const routes: Record<string, Handler> = {
  "GET /api/health": async () => Response.json({ ok: true }),
  ...authRoutes,
  ...familyRoutes,
  ...pinRoutes,
  ...passkeyRoutes,
  ...pushRoutes,
  ...clockRoutes,
  ...syncRoutes,
  ...photoRoutes,
  ...recogniseRoutes,
  ...weatherRoutes,
  ...copyRoutes,
  ...binRoutes,
}

async function answer(request: Request, env: Env, url: URL): Promise<Response> {
  const line = `${request.method} ${url.pathname}`, cut = line.lastIndexOf("/") + 1
  const handler = routes[line] ?? routes[line.slice(0, cut)]
  if (!handler) return Response.json({ error: "unknown" }, { status: 404 })
  const origin = request.headers.get("origin")
  if (request.method !== "GET" && origin && origin !== url.origin) return Response.json({ error: "elsewhere" }, { status: 403 })

  try {
    const me = await who(request, env)
    const response = await handler({ request, env, url, me }, line.slice(cut))
    if (me?.renewed && !response.headers.has("set-cookie")) response.headers.append("set-cookie", me.renewed)
    return response
  } catch (e) {
    if (e instanceof Refused) return Response.json({ error: e.code }, { status: e.status })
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
    await remind(env, event.scheduledTime)
    await warn(env, event.scheduledTime)
    await tidy(env, event.scheduledTime)
    await copy(env, event.scheduledTime)
    await look(env, event.scheduledTime)
  },
} satisfies ExportedHandler<Env>
