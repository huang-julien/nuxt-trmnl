import { createError, defineHandler, getRouterParam, getValidatedQuery } from 'nuxt/server'
import { renderTrmnlDeviceScreen, takeTrmnlDeviceScreen, verifyTrmnlImageQuery } from '../device'
import { renderTrmnlSignedScreen } from '../handler/dashboard'
import { trmnlImageResponse } from '../response'
import { notFound } from '../schema/common'
import { trmnlImageQuerySchema } from '../schema/image'

export default defineHandler(async (event) => {
  const query = await getValidatedQuery(event, trmnlImageQuerySchema, { onError: notFound })
  if ('s' in query) {
    const image = await renderTrmnlSignedScreen(query, event)
    if (!image) throw createError({ status: 404 })
    return trmnlImageResponse(image)
  }

  const device = await verifyTrmnlImageQuery(query)
  if (!device) throw createError({ status: 404 })

  const filename = (getRouterParam(event, 'name') || '').replace(/\.png$/, '')
  // Another instance may have answered /api/display: render again then.
  const screen =
    takeTrmnlDeviceScreen(device.id, filename) || (await renderTrmnlDeviceScreen(device, event))
  if (!screen?.image) throw createError({ status: 404 })

  return trmnlImageResponse(screen.image)
})
