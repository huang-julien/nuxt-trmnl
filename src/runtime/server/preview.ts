import { createError, defineHandler, getRouterParam } from 'nuxt/server'
import { renderTrmnlScreen } from './render'

// Dev-only: GET /__trmnl__/<screen>.png or /__trmnl__/<screen>.html
export default defineHandler(async (event) => {
  const param = getRouterParam(event, 'name') || ''
  const result = await renderTrmnlScreen(param.replace(/\.(png|html)$/, ''))
  if (!result) throw createError({ status: 404, statusText: 'Unknown TRMNL screen' })

  const html = param.endsWith('.html')
  return new Response(html ? result.html : result.data, {
    headers: { 'content-type': html ? 'text/html; charset=utf-8' : result.contentType },
  })
})
