import { ref } from "vue"

const media = matchMedia("(min-width: 720px) and (min-height: 500px)")
/** A tablet or a computer: the menu at the top, and plants as a grid of photos. A phone on its side is wide too, but low. The same sizes are in style.css. */
export const wide = ref(media.matches)
media.addEventListener("change", () => { wide.value = media.matches })
