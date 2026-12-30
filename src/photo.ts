interface Piece { x: number; y: number; width: number; height: number }
/** A piece of a photo as a JPEG, its longer side of so many dots, or fewer where it would not be small enough otherwise. */
async function draw(photo: ImageBitmap, { x, y, width, height }: Piece, longest: number, most: number): Promise<Blob> {
  const canvas = document.createElement("canvas")
  for (let side = longest; ; side = Math.round(side * 0.75)) {
    const scale = side / Math.max(width, height)
    canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale))
    const pen = canvas.getContext("2d")!
    pen.imageSmoothingQuality = "high"
    // a JPEG knows nothing transparent: it would be black
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.drawImage(photo, x, y, width, height, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.75, 0.65, 0.55]) {
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality))
      if (!blob) throw new Error("other")
      if (blob.size <= most) return blob
    }
  }
}
const read = (file: Blob) => createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error("photo") })

/**
 * Makes a photo small enough to keep, the right way up, and without the place and time a camera hides in it.
 * A phone shows it 1170 dots wide: beyond 1280 at this quality it takes twice the room and looks the same.
 */
export async function shrink(file: Blob, longest = 1280, most = 200_000): Promise<Blob> {
  const photo = await read(file), { width, height } = photo
  try { return await draw(photo, { x: 0, y: 0, width, height }, Math.min(longest, Math.max(width, height)), most) } finally { photo.close() }
}
/** The picture of a person: a square of a photo, as many dots as the largest circle of the app has on a phone. */
export async function cut(file: Blob, { x, y, side }: { x: number; y: number; side: number }): Promise<Blob> {
  const photo = await read(file)
  try { return await draw(photo, { x, y, width: side, height: side }, 256, 40_000) } finally { photo.close() }
}
