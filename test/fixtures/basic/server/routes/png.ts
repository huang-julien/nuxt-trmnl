import { createError, defineHandler, getQuery } from 'nuxt/server'
import { renderTrmnlScreen } from '#trmnl/server'

export default defineHandler(async (event) => {
  const result = await renderTrmnlScreen(String(getQuery(event).screen), { event })
  if (!result) throw createError({ status: 404 })
  return new Response(result.data, { headers: { 'content-type': result.contentType } })
})
