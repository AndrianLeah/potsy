import { createRouter, createWebHistory } from "vue-router"
import { device, installed } from "./device.ts"
import Add from "./screens/Add.vue"
import Enter from "./screens/Enter.vue"
import Family from "./screens/Family.vue"
import Home from "./screens/Home.vue"
import Install from "./screens/Install.vue"
import Join from "./screens/Join.vue"
import Names from "./screens/Names.vue"
import NewHome from "./screens/NewHome.vue"
import Place from "./screens/Place.vue"
import PlaceForm from "./screens/PlaceForm.vue"
import Plants from "./screens/Plants.vue"
import Settings from "./screens/Settings.vue"
import Where from "./screens/Where.vue"
import { session } from "./store/session.ts"

declare module "vue-router" { interface RouteMeta { /** The bar at the bottom is there, with this one lit. */ tab?: "plants" | "home" | "add" } }

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: Plants, meta: { tab: "plants" } },
    { path: "/add", component: Add, meta: { tab: "add" } },
    { path: "/add/names", component: Names },
    { path: "/add/where", component: Where },
    { path: "/home", component: Home, meta: { tab: "home" } },
    { path: "/place/new", component: PlaceForm },
    { path: "/place/:id", component: Place, meta: { tab: "home" } },
    { path: "/place/:id/edit", component: PlaceForm },
    { path: "/family", component: Family, meta: { tab: "home" } },
    { path: "/settings", component: Settings, meta: { tab: "home" } },
    { path: "/enter", component: Enter },
    { path: "/new", component: NewHome },
    { path: "/i/:token", component: Join },
    { path: "/install", component: Install },
    { path: "/:rest(.*)", redirect: "/" },
  ],
  scrollBehavior: (_to, _from, before) => before ?? { top: 0 },
})

const open = new Set(["/enter", "/new"])
router.beforeEach((to) => {
  const outside = open.has(to.path) || to.path.startsWith("/i/")
  if (session.me) return outside || (to.path === "/install" && (installed || device === "computer")) ? "/" : true
  return outside ? true : "/enter"
})

/** To the screen before, or to `parent` when the app was opened right here. */
export function goBack(parent: string): void {
  if ((history.state as { back?: string } | null)?.back) router.back()
  else void router.replace(parent)
}
