import { createError, defineHandler } from 'nuxt/server'
import { renderTrmnlScreen } from '#trmnl/server'

export default defineHandler(async (event) => {
  const result = await renderTrmnlScreen('hello', { event })
  if (!result) throw createError({ status: 404 })
  return new Response(result.data, { headers: { 'content-type': result.contentType } })
})
