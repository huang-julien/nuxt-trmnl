import { createError, defineHandler, getQuery } from 'nuxt/server'
import { renderTrmnlScreen } from '#trmnl/server'

export default defineHandler(async (event) => {
  const { name, html } = getQuery(event)
  const result = await renderTrmnlScreen(String(name), { event })
  if (!result) throw createError({ status: 404 })
  return html
    ? result.html
    : new Response(result.data, { headers: { 'content-type': result.contentType } })
})
