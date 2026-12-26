export interface Small { blob: Blob; width: number; height: number }

/** Makes a photo small enough to send, the right way up, and without the place and time a camera hides in it. */
export async function shrink(file: Blob, longest = 1600, most = 300_000): Promise<Small> {
  const photo = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error("photo") }), canvas = document.createElement("canvas")
  try {
    for (let side = Math.min(longest, Math.max(photo.width, photo.height)); ; side = Math.round(side * 0.75)) {
      const scale = side / Math.max(photo.width, photo.height)
      canvas.width = Math.max(1, Math.round(photo.width * scale)); canvas.height = Math.max(1, Math.round(photo.height * scale))
      canvas.getContext("2d")!.drawImage(photo, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.82, 0.7, 0.55]) {
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality))
        if (!blob) throw new Error("other")
        if (blob.size <= most) return { blob, width: canvas.width, height: canvas.height }
      }
    }
  } finally { photo.close() }
}
