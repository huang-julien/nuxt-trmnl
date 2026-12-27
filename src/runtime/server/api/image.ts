import { createError, defineHandler, getRouterParam, getValidatedQuery } from 'nuxt/server'
import { renderTrmnlSignedScreen } from '../image'
import { TrmnlImageResponse } from '../TrmnlImageResponse'
import { notFound } from '../schema/common'
import { trmnlScreenImageQuerySchema } from '../schema/image'

export default defineHandler(async (event) => {
  const query = await getValidatedQuery(event, trmnlScreenImageQuerySchema, { onError: notFound })
  const filename = (getRouterParam(event, 'name') || '').replace(/\.png$/, '')
  const image = await renderTrmnlSignedScreen(filename, query, event)
  if (!image) throw createError({ status: 404 })
  return new TrmnlImageResponse(image)
})
