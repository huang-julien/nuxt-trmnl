import { defineHandler, readBody } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { readTrmnlDeviceWithKey } from '../device'
import type { TrmnlDevice, TrmnlDeviceKeyOptions } from '../device'

export type TrmnlLog = Record<string, unknown>

export type TrmnlLogCallback = (
  event: RequestEvent,
  device: TrmnlDevice,
  logs: TrmnlLog[],
) => void | Promise<void>

/**
 * The logs the TRMNL firmware posts. Export it from `server/api/log.post.ts`.
 * The callback runs for registered devices only.
 */
export function defineTrmnlLogHandler(
  callback?: TrmnlLogCallback,
  { verifyKey }: TrmnlDeviceKeyOptions = {},
) {
  return defineHandler(async (event) => {
    const device = await readTrmnlDeviceWithKey(event, verifyKey)
    if (device && callback) {
      const body = await readBody<{ logs?: TrmnlLog[] }>(event).catch(() => undefined)
      await callback(event, device, Array.isArray(body?.logs) ? body.logs : [])
    }
    return new Response(null, { status: 204 })
  })
}
