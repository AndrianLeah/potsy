// Light or dark, and with animations or not: before anything is drawn, so that nobody in the dark sees a white flash.
// Chosen in Settings (src/look.ts), else as the device. The colours are those of the page in src/style.css.
(() => {
  const root = document.documentElement, bars = document.querySelectorAll("meta[name=theme-color]"), COLOURS = { light: "#FFFFFF", dark: "#101512" }
  const dark = matchMedia("(prefers-color-scheme: dark)"), less = matchMedia("(prefers-reduced-motion: reduce)")
  const set = () => {
    const look = localStorage.getItem("look"), moves = localStorage.getItem("moves")
    root.dataset.look = look || (dark.matches ? "dark" : "light")
    root.toggleAttribute("data-still", moves ? moves === "no" : less.matches)
    for (const b of bars) b.content = COLOURS[look || (b.media.includes("dark") ? "dark" : "light")]
  }
  set()
  dark.addEventListener("change", set); less.addEventListener("change", set); addEventListener("look", set); addEventListener("storage", set)
})()
