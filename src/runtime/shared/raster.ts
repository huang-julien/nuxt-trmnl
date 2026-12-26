import { measure, render } from 'takumi-js'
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

const DOWNLOAD_TIMEOUT = 5000

// What one image downloaded, by URL. A failure stays in it, so that it is not tried a second time.
class Downloads extends Map<string, Promise<ArrayBuffer>> {
  override delete() {
    return false
  }
}

const MAX_RENDERS = 2
let rendering = 0
const waiting: (() => void)[] = []

async function inTurn<T>(draw: () => Promise<T>): Promise<T> {
  if (rendering < MAX_RENDERS) rendering++
  // whoever finishes hands its place over, so the count does not change
  else await new Promise<void>((resolve) => waiting.push(resolve))
  try {
    return await draw()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else rendering--
  }
}

/** HTML and CSS -> Takumi -> dithered e-ink PNG. */
export async function rasterizeTrmnlHtml(
  html: string,
  css: string,
  options: RasterizeOptions = {},
): Promise<RenderedTrmnlScreen> {
  const { width = 800, height = 480, depth = 2, devicePixelRatio = 1 } = options
  if (!isTrmnlSide(width) || !isTrmnlSide(height))
    throw new RangeError(
      `[nuxt-trmnl] Cannot render a ${width}x${height} image: width and height are whole numbers from 1 to ${MAX_TRMNL_SIDE}.`,
    )
  if (!(Number.isFinite(devicePixelRatio) && devicePixelRatio > 0))
    throw new RangeError(
      `[nuxt-trmnl] Cannot render with a devicePixelRatio of ${devicePixelRatio}: it is a number above 0.`,
    )
  const takumi = {
    width,
    height,
    devicePixelRatio,
    css,
    images: { fetchCache: new Downloads(), timeout: DOWNLOAD_TIMEOUT, throwOnError: false },
  }
  await measure(html, takumi)
  return inTurn(async () => {
    const raw = await render(html, { ...takumi, format: 'raw' })
    return { html, data: toEinkPng(raw, width, height, depth), contentType: 'image/png' }
  })
}
