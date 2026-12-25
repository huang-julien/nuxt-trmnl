import { render } from 'takumi-js'
import { toEinkPng } from './eink'
import { isTrmnlSide, MAX_TRMNL_SIDE } from './size'

export interface RasterizeOptions {
  /** Output width in pixels. @default 800 */
  width?: number
  /** Output height in pixels. @default 480 */
  height?: number
  /** Bits per pixel: 1 (black/white), 2 (4 grays) or 4 (16 grays). @default 2 */
  depth?: 1 | 2 | 4
  /** CSS pixel ratio, for example 1.8 on a TRMNL X. @default 1 */
  devicePixelRatio?: number
}

export interface RenderedTrmnlScreen {
  html: string
  data: Uint8Array<ArrayBuffer>
  contentType: 'image/png'
}

/** HTML and CSS -> Takumi -> dithered e-ink PNG. */
export async function rasterizeTrmnlHtml(
  html: string,
  css: string,
  options: RasterizeOptions = {},
): Promise<RenderedTrmnlScreen> {
  const { width = 800, height = 480, depth = 2, devicePixelRatio = 1 } = options
  // The pixels are allocated before anything is drawn: a size from a request must not decide how much memory that is.
  if (!isTrmnlSide(width) || !isTrmnlSide(height))
    throw new RangeError(
      `[nuxt-trmnl] Cannot render a ${width}x${height} image: width and height are whole numbers from 1 to ${MAX_TRMNL_SIDE}.`,
    )
  if (!(Number.isFinite(devicePixelRatio) && devicePixelRatio > 0))
    throw new RangeError(
      `[nuxt-trmnl] Cannot render with a devicePixelRatio of ${devicePixelRatio}: it is a number above 0.`,
    )
  const raw = await render(html, { width, height, devicePixelRatio, css, format: 'raw' })
  return { html, data: toEinkPng(raw, width, height, depth), contentType: 'image/png' }
}
