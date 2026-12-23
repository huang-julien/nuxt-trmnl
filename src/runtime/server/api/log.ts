import { defineHandler, readBody } from 'nuxt/server'
import { readTrmnlDeviceWithKey, trmnlHooks } from '../device'
import type { TrmnlLogContext } from '../device'

export default defineHandler(async (event) => {
  const device = await readTrmnlDeviceWithKey(event)
  if (device) {
    const body = await readBody<{ logs?: TrmnlLogContext['logs'] }>(event).catch(() => undefined)
    await trmnlHooks().callHook(
      'trmnl:log',
      { device, logs: Array.isArray(body?.logs) ? body.logs : [] },
      event,
    )
  }
  return new Response(null, { status: 204 })
})
