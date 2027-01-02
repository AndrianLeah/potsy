/**
 * A page in columns (`sections` in style.css) is balanced by the browser: a group that grows under the finger would send others to
 * another column. So from the first touch on, what stands at the top of a column stays there, until the window has another width.
 */
export function keepColumns(e: Event): void {
  const page = e.currentTarget as HTMLElement
  let left = page.getBoundingClientRect().left
  for (const it of page.querySelectorAll(":scope > .half > :not(dialog, .last)")) {
    const at = it.getClientRects()[0]?.left
    if (at === undefined) continue
    it.toggleAttribute("data-column", at > left + 100)
    left = at
  }
}
let width = innerWidth
addEventListener("resize", () => {
  if (innerWidth === width) return
  width = innerWidth
  for (const it of document.querySelectorAll("[data-column]")) it.removeAttribute("data-column")
})
