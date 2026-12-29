import type { RequestEvent } from 'nuxt/server'
import { isSameTrmnlApiKey, sign, trmnlImageName, trmnlImageUrl } from '../device'
import { renderTrmnlScreenOrError } from './screen'
import type { RenderedTrmnlScreen } from './screen'
import type { TrmnlScreenImageQuery } from '../schema/image'

export interface TrmnlSignedScreen {
  screen: string
  props?: Record<string, unknown>
  width: number
  height: number
  depth: 1 | 2 | 4
  devicePixelRatio: number
}

// The firmware keeps the image URL in a 1024-byte buffer.
const MAX_URL_LENGTH = 1000

// Images the handlers just rendered, by the signature of their URL. Another instance renders again from the URL.
// The signature covers the name, a hash of the image: two images never share an entry.
const rendered = new Map<string, RenderedTrmnlScreen>()
const MAX_RENDERED = 64

const payload = (filename: string, query: URLSearchParams) =>
  `${filename}?` +
  [...query]
    .filter(([name]) => name !== 'sig')
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map((pair) => pair.join('='))
    .join('&')

/**
 * Name and signed URL of an image on the module's image route. The URL says how to render the screen again,
 * and expires after `lifetime` seconds. `url` is `null` when the props do not fit in a URL the firmware accepts.
 */
export async function signTrmnlScreenImage(
  event: RequestEvent,
  image: RenderedTrmnlScreen,
  options: TrmnlSignedScreen,
  lifetime: number,
): Promise<{ filename: string; url: string | null }> {
  const filename = await trmnlImageName(image)
  const query = new URLSearchParams({
    s: options.screen,
    w: String(options.width),
    h: String(options.height),
    d: String(options.depth),
    r: String(options.devicePixelRatio),
    exp: String(Math.floor(Date.now() / 1000) + lifetime),
  })
  if (options.props) query.set('p', JSON.stringify(options.props))
  const signature = await sign('screen', payload(filename, query))
  query.set('sig', signature)

  const url = trmnlImageUrl(event, filename, query.toString())
  if (url.length > MAX_URL_LENGTH) return { filename, url: null }

  rendered.set(signature, image)
  if (rendered.size > MAX_RENDERED) rendered.delete(rendered.keys().next().value!)
  return { filename, url }
}

/** The image behind a URL of `signTrmnlScreenImage`: `filename` is its name in the path, without `.png`. */
export async function renderTrmnlSignedScreen(
  filename: string,
  values: TrmnlScreenImageQuery,
  event: RequestEvent,
): Promise<RenderedTrmnlScreen | null> {
  if (!(Number(values.exp) > Date.now() / 1000)) return null
  const query = new URLSearchParams(values)
  if (!isSameTrmnlApiKey(values.sig, await sign('screen', payload(filename, query)))) return null

  const cached = rendered.get(values.sig)
  if (cached) return cached

  const { image } = await renderTrmnlScreenOrError(values.s, {
    width: Number(values.w),
    height: Number(values.h),
    depth: Number(values.d) as 1 | 2 | 4,
    devicePixelRatio: Number(values.r),
    props: values.p ? JSON.parse(values.p) : undefined,
    event,
  })
  return image
}
