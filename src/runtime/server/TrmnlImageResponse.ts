import type { RenderedTrmnlScreen } from './render'

/** 
 * The HTTP response that serves a rendered screen as an image. 
 * @param image The rendered TRMNL screen to serve as an image.
 * @param init Optional response initialization options.
 */
export class TrmnlImageResponse extends Response {
  constructor(image: RenderedTrmnlScreen, init?: ResponseInit) {
    const headers = new Headers(init?.headers)
    headers.set('content-type', image.contentType)
    // TRMNL's Alias and Redirect plugins need `content-length`.
    headers.set('content-length', String(image.data.byteLength))
    if (!headers.has('cache-control')) headers.set('cache-control', 'no-store')
    super(image.data, { ...init, headers })
  }
}
