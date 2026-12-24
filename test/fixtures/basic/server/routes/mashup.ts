import { createError, defineHandler, getQuery } from 'nuxt/server'
import { renderTrmnlScreen } from '#trmnl/server'

export default defineHandler(async (event) => {
  const { screen } = getQuery(event)
  const result = await renderTrmnlScreen(typeof screen === 'string' ? screen : 'mashup', {
    event,
    devicePixelRatio: 2,
  })
  if (!result) throw createError({ status: 404 })
  return result.html
})
