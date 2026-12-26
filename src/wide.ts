import { ref } from "vue"

const media = matchMedia("(min-width: 1100px)")
/** A computer's window: a list stays at the left, and what was chosen opens beside it. The same width is in style.css. */
export const wide = ref(media.matches)
media.addEventListener("change", () => { wide.value = media.matches })
/** Where the row leads whose page is open beside the list. Empty where there is no such list. */
export const shown = ref("")
