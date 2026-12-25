import { createError, defineHandler, getValidatedQuery } from 'nuxt/server'
import { renderTrmnlSignedScreen } from '../image'
import { trmnlImageResponse } from '../response'
import { notFound } from '../schema/common'
import { trmnlScreenImageQuerySchema } from '../schema/image'

export default defineHandler(async (event) => {
  const query = await getValidatedQuery(event, trmnlScreenImageQuerySchema, { onError: notFound })
  const image = await renderTrmnlSignedScreen(query, event)
  if (!image) throw createError({ status: 404 })
  return trmnlImageResponse(image)
})
