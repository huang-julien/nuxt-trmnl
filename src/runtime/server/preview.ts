import { createError, defineHandler, getQuery, getRouterParam } from 'nuxt/server'
import { renderTrmnlScreen } from './render'
import type { RenderTrmnlScreenOptions } from './render'

const number = (value: unknown) => {
  const parsed = Number(value)
  return value !== undefined && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}

// Dev-only: GET /__trmnl__/<screen>.png or /__trmnl__/<screen>.html
// Query: width, height, depth (1, 2 or 4), dpr, props (JSON object).
export default defineHandler(async (event) => {
  const param = getRouterParam(event, 'name') || ''
  const query = getQuery(event)

  const depth = number(query.depth)
  if (depth !== undefined && depth !== 1 && depth !== 2 && depth !== 4) {
    throw createError({ status: 400, statusText: 'depth must be 1, 2 or 4' })
  }

  let props: RenderTrmnlScreenOptions['props']
  if (typeof query.props === 'string') {
    try {
      props = JSON.parse(query.props)
    }
    catch {
      throw createError({ status: 400, statusText: 'props must be a JSON object' })
    }
  }

  const result = await renderTrmnlScreen(param.replace(/\.(png|html)$/, ''), {
    width: number(query.width),
    height: number(query.height),
    depth,
    devicePixelRatio: number(query.dpr),
    props,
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
