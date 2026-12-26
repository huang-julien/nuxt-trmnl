import { createError, defineHandler, getQuery } from 'nuxt/server'
import { renderTrmnlScreen } from '#trmnl/server'

export default defineHandler(async (event) => {
  const { width, src } = getQuery(event)
  const result = await renderTrmnlScreen(src ? 'remote' : 'hello', {
    event,
    props: src ? { src } : undefined,
    width: width ? Number(width) : undefined,
  }).catch((error) => {
    throw createError({ status: 400, statusText: (error as Error).name })
  })
  if (!result) throw createError({ status: 404 })
  return new Response(result.data, { headers: { 'content-type': result.contentType } })
})
