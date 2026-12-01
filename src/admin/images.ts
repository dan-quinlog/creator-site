/** Longest edge of uploaded images, in pixels. */
export const MAX_IMAGE_EDGE = 1600
/** Reject source files larger than this before trying to decode them. */
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024

export interface PreparedImage {
  blob: Blob
  extension: 'webp' | 'jpg'
}

/** Scale (width, height) down to fit within `max` on the longest edge. Never upscales. */
export function fitWithin(width: number, height: number, max = MAX_IMAGE_EDGE): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= max) return { width, height }
  const scale = max / longest
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export class ImageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ImageError'
  }
}

/**
 * Resize a picked file in the browser and re-encode it (WebP, or JPEG where the browser can't
 * encode WebP). Large phone photos become ~200–500 KB, and the feed never sees huge files.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith('image/')) throw new ImageError(`${file.name} is not an image.`)
  if (file.size > MAX_SOURCE_BYTES) throw new ImageError(`${file.name} is larger than 30 MB.`)

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new ImageError(`${file.name} couldn't be read. Try saving it as a JPEG or PNG first.`)
  }

  const { width, height } = fitWithin(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new ImageError('This browser cannot resize images.')
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

  const webp = await encode('image/webp', 0.82)
  // Browsers that can't encode WebP silently return PNG instead.
  if (webp && webp.type === 'image/webp') return { blob: webp, extension: 'webp' }
  const jpeg = await encode('image/jpeg', 0.85)
  if (!jpeg) throw new ImageError(`${file.name} couldn't be converted.`)
  return { blob: jpeg, extension: 'jpg' }
}
