import { createError, defineHandler, getRouterParam, getValidatedQuery } from 'nuxt/server'
import { renderTrmnlScreen } from './render'
import { trmnlPreviewQuerySchema } from './schema/preview'

// Dev-only: GET /__trmnl__/<screen>.png or /__trmnl__/<screen>.html
// Query: width, height, depth (1, 2 or 4), dpr, props (JSON object).
export default defineHandler(async (event) => {
  const param = getRouterParam(event, 'name') || ''
  const { dpr, ...options } = await getValidatedQuery(event, trmnlPreviewQuerySchema)

  const result = await renderTrmnlScreen(param.replace(/\.(png|html)$/, ''), {
    ...options,
    devicePixelRatio: dpr,
    event,
  })
  if (!result) throw createError({ status: 404, statusText: 'Unknown TRMNL screen' })

  const html = param.endsWith('.html')
  return new Response(html ? result.html : result.data, {
    headers: {
      'content-type': html ? 'text/html; charset=utf-8' : result.contentType,
      'cache-control': 'no-store',
    },
  })
})
