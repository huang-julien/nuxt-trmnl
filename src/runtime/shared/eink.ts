import { encode } from 'fast-png'

/**
 * RGBA pixels -> grayscale -> Floyd-Steinberg dithering to `2 ** depth` gray levels
 * -> grayscale PNG packed at `depth` bits per pixel.
 */
export function toEinkPng(
  rgba: Uint8Array,
  width: number,
  height: number,
  depth: 1 | 2 | 4,
): Uint8Array<ArrayBuffer> {
  const max = (1 << depth) - 1
  const gray = new Float32Array(width * height)
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
    const alpha = rgba[j + 3]! / 255
    const luma = 0.299 * rgba[j]! + 0.587 * rgba[j + 1]! + 0.114 * rgba[j + 2]!
    // composite on white, the colour of a blank e-ink panel
    gray[i] = luma * alpha + 255 * (1 - alpha)
  }

  // fast-png expects data already packed for bit depths under 8, each row padded to a byte
  const rowBytes = Math.ceil((width * depth) / 8)
  const packed = new Uint8Array(rowBytes * height)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const old = gray[i]!
      const level = Math.min(max, Math.max(0, Math.round((old / 255) * max)))
      const error = old - (level * 255) / max

      if (x + 1 < width) gray[i + 1]! += (error * 7) / 16
      if (y + 1 < height) {
        if (x > 0) gray[i + width - 1]! += (error * 3) / 16
        gray[i + width]! += (error * 5) / 16
        if (x + 1 < width) gray[i + width + 1]! += error / 16
      }

      const bit = x * depth
      packed[y * rowBytes + (bit >> 3)]! |= level << (8 - depth - (bit & 7))
    }
  }

  return encode(
    { width, height, data: packed, depth, channels: 1 },
    { zlib: { level: 9 } },
  ) as Uint8Array<ArrayBuffer>
}
