import { createApp, watch } from "vue"
import App from "./App.vue"
import "./device.ts"
import { router } from "./router.ts"
import { refresh, session } from "./store/session.ts"
import "./style.css"
import { loadWords } from "./words/index.ts"

void loadWords().then(() => {
  createApp(App).use(router).mount("#app")
  // The app opens with what it remembers; the server's answer may then move it.
  watch(() => session.me, (me) => { if (!me) void router.replace("/enter") })
  if (!location.pathname.startsWith("/i/") || session.me) void refresh()
})

if (import.meta.env.PROD) void navigator.serviceWorker?.register("/sw.js")
