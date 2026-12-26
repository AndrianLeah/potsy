import { createRouter, createWebHistory } from "vue-router"
import { device, installed } from "./device.ts"
import Enter from "./screens/Enter.vue"
import Install from "./screens/Install.vue"
import Join from "./screens/Join.vue"
import NewHome from "./screens/NewHome.vue"
import Trial from "./screens/Trial.vue"
import { session } from "./store/session.ts"

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: Trial },
    { path: "/enter", component: Enter },
    { path: "/new", component: NewHome },
    { path: "/i/:token", component: Join },
    { path: "/install", component: Install },
    { path: "/:rest(.*)", redirect: "/" },
  ],
})

const open = new Set(["/enter", "/new"])
router.beforeEach((to) => {
  const outside = open.has(to.path) || to.path.startsWith("/i/")
  if (session.me) return outside || (to.path === "/install" && (installed || device === "computer")) ? "/" : true
  return outside ? true : "/enter"
})
