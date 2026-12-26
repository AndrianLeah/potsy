import { onBeforeUnmount, onMounted, ref } from "vue"

/** Files dropped anywhere on the page, as long as this screen is there. True while they are held over it. */
export function useDrop(dropped: (files: File[]) => void) {
  const over = ref(false)
  let gone = 0
  const files = (e: DragEvent) => e.dataTransfer?.types.includes("Files")
  function hold(e: DragEvent): void {
    if (!files(e)) return
    e.preventDefault(); over.value = true
    // said again and again as long as they are held; nothing says when they go away
    clearTimeout(gone); gone = window.setTimeout(() => { over.value = false }, 400)
  }
  function drop(e: DragEvent): void {
    if (!files(e)) return
    // or the browser would open the photo in place of the app
    e.preventDefault(); over.value = false
    const all = [...e.dataTransfer!.files]
    if (all.length) dropped(all)
  }
  onMounted(() => { addEventListener("dragover", hold); addEventListener("drop", drop) })
  onBeforeUnmount(() => { removeEventListener("dragover", hold); removeEventListener("drop", drop); clearTimeout(gone) })
  return over
}
