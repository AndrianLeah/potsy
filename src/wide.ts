import { ref } from "vue"

const media = matchMedia("(min-width: 720px) and (min-height: 500px)")
/** A tablet or a computer: the menu at the top, and plants as a grid of photos. A phone on its side is wide too, but low. The same sizes are in style.css. */
export const wide = ref(media.matches)
media.addEventListener("change", () => { wide.value = media.matches })

const more = matchMedia("(min-width: 820px) and (min-height: 500px)")
/** The menu at the top has room for the name of the family too, in every language. */
export const roomy = ref(more.matches)
more.addEventListener("change", () => { roomy.value = more.matches })
