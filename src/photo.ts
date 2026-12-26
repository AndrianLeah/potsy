/**
 * Makes a photo small enough to keep, the right way up, and without the place and time a camera hides in it.
 * A phone shows it 1170 dots wide: beyond 1280 at this quality it takes twice the room and looks the same.
 */
export async function shrink(file: Blob, longest = 1280, most = 200_000): Promise<Blob> {
  const photo = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error("photo") }), canvas = document.createElement("canvas")
  try {
    for (let side = Math.min(longest, Math.max(photo.width, photo.height)); ; side = Math.round(side * 0.75)) {
      const scale = side / Math.max(photo.width, photo.height)
      canvas.width = Math.max(1, Math.round(photo.width * scale)); canvas.height = Math.max(1, Math.round(photo.height * scale))
      const pen = canvas.getContext("2d")!
      pen.imageSmoothingQuality = "high"
      pen.drawImage(photo, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.75, 0.65, 0.55]) {
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality))
        if (!blob) throw new Error("other")
        if (blob.size <= most) return blob
      }
    }
  } finally { photo.close() }
}
