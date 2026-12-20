import { createError, defineHandler } from 'nuxt/server'
import { renderTrmnlScreen } from '#trmnl'

export default defineHandler(async () => {
  const result = await renderTrmnlScreen('hello')
  if (!result) throw createError({ status: 404 })
  return new Response(result.data, { headers: { 'content-type': result.contentType } })
})
