import type { RenderedTrmnlScreen } from './render'

// TRMNL's Alias and Redirect plugins need `content-length`.
export const trmnlImageResponse = (image: RenderedTrmnlScreen) =>
  new Response(image.data, {
    headers: {
      'content-type': image.contentType,
      'content-length': String(image.data.byteLength),
      'cache-control': 'no-store',
    },
  })
