// Everything the server answers. A new topic is one more file with its routes, and one more line here; tests/server/apart.test.ts then asks how it keeps families apart.
import { authRoutes } from "./auth.ts"
import { binRoutes } from "./bin.ts"
import { clockRoutes } from "./clock.ts"
import { copyRoutes } from "./copy.ts"
import { familyRoutes } from "./family.ts"
import { houseRoutes } from "./house.ts"
import type { Handler } from "./http.ts"
import { inviteRoutes } from "./invite.ts"
import { leaveRoutes } from "./leave.ts"
import { passkeyRoutes } from "./passkey.ts"
import { photoRoutes } from "./photos.ts"
import { pictureRoutes } from "./picture.ts"
import { pinRoutes } from "./pin.ts"
import { pushRoutes } from "./push.ts"
import { recogniseRoutes } from "./recognise.ts"
import { syncRoutes } from "./sync.ts"
import { weatherRoutes } from "./weather.ts"

/** A route that ends with "/" takes the rest of the address. */
export const routes: Record<string, Handler> = {
  "GET /api/health": async () => Response.json({ ok: true }),
  ...authRoutes,
  ...binRoutes,
  ...clockRoutes,
  ...copyRoutes,
  ...familyRoutes,
  ...houseRoutes,
  ...inviteRoutes,
  ...leaveRoutes,
  ...passkeyRoutes,
  ...photoRoutes,
  ...pictureRoutes,
  ...pinRoutes,
  ...pushRoutes,
  ...recogniseRoutes,
  ...syncRoutes,
  ...weatherRoutes,
}
