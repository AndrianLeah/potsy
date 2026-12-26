import { createRouter, createWebHistory } from "vue-router"
import { device, installed } from "./device.ts"
import { calm } from "./effects.ts"
import Add from "./screens/Add.vue"
import Area from "./screens/Area.vue"
import Enter from "./screens/Enter.vue"
import Family from "./screens/Family.vue"
import Home from "./screens/Home.vue"
import Install from "./screens/Install.vue"
import Join from "./screens/Join.vue"
import Names from "./screens/Names.vue"
import NewHome from "./screens/NewHome.vue"
import Person from "./screens/Person.vue"
import Place from "./screens/Place.vue"
import PlaceForm from "./screens/PlaceForm.vue"
import Plant from "./screens/Plant.vue"
import PlantForm from "./screens/PlantForm.vue"
import Plants from "./screens/Plants.vue"
import Settings from "./screens/Settings.vue"
import Sources from "./screens/Sources.vue"
import Today from "./screens/Today.vue"
import Where from "./screens/Where.vue"
import { session } from "./store/session.ts"

declare module "vue-router" { interface RouteMeta { /** The bar at the bottom is there, with this one lit. */ tab?: "today" | "plants" | "home" | "add" } }

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: Today, meta: { tab: "today" } },
    { path: "/plants", component: Plants, meta: { tab: "plants" } },
    { path: "/plant/:id", component: Plant, meta: { tab: "plants" } },
    { path: "/plant/:id/edit", component: PlantForm },
    { path: "/add", component: Add, meta: { tab: "add" } },
    { path: "/add/names", component: Names },
    { path: "/add/where", component: Where },
    { path: "/home", component: Home, meta: { tab: "home" } },
    { path: "/place/new", component: PlaceForm },
    { path: "/place/:id", component: Place, meta: { tab: "home" } },
    { path: "/place/:id/edit", component: PlaceForm },
    { path: "/area", component: Area, meta: { tab: "home" } },
    { path: "/family", component: Family, meta: { tab: "home" } },
    { path: "/family/:id", component: Person, meta: { tab: "home" } },
    { path: "/settings", component: Settings, meta: { tab: "home" } },
    { path: "/sources", component: Sources, meta: { tab: "home" } },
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

/** Between a list and a plant's page, the photo grows from one place to the other. */
router.beforeResolve((to, from) => {
  const isPage = (r: typeof to) => r.matched[0]?.path === "/plant/:id", opens = isPage(to)
  if (opens === isPage(from) || !(opens ? from : to).meta.tab || calm() || !document.startViewTransition) return
  const id = String((opens ? to : from).params.id), photo = () => document.querySelector<HTMLElement>(`[data-plant="${id}"]`), before = photo()
  if (!before) return
  return new Promise<void>((go) => {
    before.style.viewTransitionName = "photo"
    document.documentElement.classList.toggle("opens", opens)
    const there = new Promise<void>((done) => { const stop = router.afterEach(() => { stop(); setTimeout(done) }) })
    const change = document.startViewTransition(async () => {
      before.style.viewTransitionName = ""
      go(); await there
      const after = photo()
      if (after) after.style.viewTransitionName = "photo"
    })
    change.ready.catch(() => { /* the app went to the background: no animation, the page changes all the same */ })
    void change.finished.finally(() => { const p = photo(); if (p) p.style.viewTransitionName = "" })
  })
})

/** To the screen before, or to `parent` when the app was opened right here. */
export function goBack(parent: string): void {
  if ((history.state as { back?: string } | null)?.back) router.back()
  else void router.replace(parent)
}
