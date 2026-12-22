import { defineHandler } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { readTrmnlDevice, trmnlApiKey } from './device'
import type { TrmnlDevice } from './device'

/** Return `false` to refuse the device, or a string to accept it with that text on its setup screen. */
// eslint-disable-next-line @typescript-eslint/no-invalid-void-type
export type TrmnlSetupCallback = (event: RequestEvent, device: TrmnlDevice) => boolean | string | void | Promise<boolean | string | void>

/**
 * The handler of `GET /api/setup`, the registration call of the TRMNL firmware.
 * Export it from `server/api/setup.get.ts`: no device can register without that file.
 */
export function defineTrmnlSetupHandler(callback?: TrmnlSetupCallback) {
  // The firmware reads `status` from the body: 200 stores the key, 404 shows "MAC not registered".
  return defineHandler(async (event) => {
    const device = await readTrmnlDevice(event)
    if (!device) return { status: 404, message: 'Missing ID header' }

    const result = await callback?.(event, device)
    if (result === false) return { status: 404, message: 'Device not registered' }

    return {
      status: 200,
      api_key: await trmnlApiKey(device.id),
      friendly_id: device.friendlyId,
      image_url: '',
      message: typeof result === 'string' ? result : 'Device registered',
    }
  })
}
