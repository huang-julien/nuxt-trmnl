import { defineHandler } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { readTrmnlDevice, trmnlApiKey } from '../device'
import type { TrmnlDevice } from '../device'

/**
 * Return `true` to accept the device, or a text to accept it with that text on its setup screen.
 * Anything else refuses it, an empty string too.
 */
export type TrmnlSetupCallback = (
  event: RequestEvent,
  device: TrmnlDevice,
) => boolean | string | Promise<boolean | string>

/**
 * Registration call of the TRMNL firmware.
 * Export it from `server/api/setup.get.ts`: no device can register without that file.
 *
 * The callback decides which devices get a key, and no device gets one without it.
 * The firmware only sends its MAC address, which is not a secret: whoever sends an accepted MAC gets that device's key.
 */
export function defineTrmnlSetupHandler(callback: TrmnlSetupCallback) {
  return defineHandler(async (event) => {
    const device = await readTrmnlDevice(event)
    if (!device) return { status: 404, message: 'Missing or invalid ID header' }

    const result = typeof callback === 'function' ? await callback(event, device) : false
    const message = typeof result === 'string' ? result : ''
    if (result !== true && !message) return { status: 404, message: 'Device not registered' }

    return {
      status: 200,
      api_key: await trmnlApiKey(device.id),
      friendly_id: device.friendlyId,
      image_url: '',
      message: message || 'Device registered',
    }
  })
}
