import { measure, render } from 'takumi-js'
import { toEinkPng } from './eink'
import { isTrmnlSide, MAX_TRMNL_SIDE } from './size'
import { createTurns } from './turns'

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

/** Reads the file the server has at a root-relative URL, `undefined` when it has none. */
export type ReadAsset = (
  url: string,
  signal?: AbortSignal | null,
) => Promise<Uint8Array<ArrayBuffer> | undefined>

export interface RasterizeContext {
  /** Reads what the screen links to with a root-relative URL. */
  readAsset?: ReadAsset
  /** Called for each file the screen is drawn without. */
  onMissing?: (url: string, error: unknown) => void
}

export interface RenderedTrmnlScreen {
  html: string
  data: Uint8Array<ArrayBuffer>
  contentType: 'image/png'
}

const DOWNLOAD_TIMEOUT = 5000
/**
 * Maximum number of bytes a single download may use.
 */
const MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024

const ROOT_RELATIVE_RE = /^\/(?!\/)/

// What one image downloaded, by URL. A failure stays in it, so that it is not tried a second time.
class Downloads extends Map<string, Promise<ArrayBuffer>> {
  override delete() {
    return false
  }
}

const before =
  (deadline: AbortSignal, readAsset?: ReadAsset): typeof fetch =>
  async (input, init) => {
    const signal = init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline
    if (!readAsset || !ROOT_RELATIVE_RE.test(String(input)))
      return fetch(input, { ...init, signal })
    const data = await readAsset(String(input), signal)
    return new Response(data, { status: data ? 200 : 404 })
  }

const offline: typeof fetch = () => Promise.reject(new Error('Not downloaded in time'))

const prepared = createTurns(8, 64)
const drawn = createTurns(2)

/** HTML and CSS -> Takumi -> dithered e-ink PNG. */
export async function rasterizeTrmnlHtml(
  html: string,
  css: string,
  options: RasterizeOptions = {},
  { readAsset, onMissing }: RasterizeContext = {},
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
  return prepared(async () => {
    const takumi = { width, height, devicePixelRatio, css }
    const downloads = new Downloads()
    const images = {
      fetchCache: downloads,
      fetch: before(AbortSignal.timeout(DOWNLOAD_TIMEOUT), readAsset),
      timeout: DOWNLOAD_TIMEOUT,
      maxBytes: MAX_DOWNLOAD_BYTES,
      // What cannot be downloaded is left out of the image: a slow host must not cost a device its screen.
      throwOnError: false,
    }
    // Laying the screen out is what downloads. Drawing then takes its turn for the pixels only, so a download
    // that drags on holds no drawing back.
    await measure(html, { ...takumi, images })
    for (const [url, download] of downloads)
      await download.catch((error: unknown) => onMissing?.(url, error))
    return drawn(async () => {
      const raw = await render(html, {
        ...takumi,
        images: { ...images, fetch: offline },
        format: 'raw',
      })
      return { html, data: toEinkPng(raw, width, height, depth), contentType: 'image/png' }
    })
  })
}
