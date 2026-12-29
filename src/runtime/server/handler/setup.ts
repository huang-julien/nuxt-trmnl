import { defineHandler } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { deriveTrmnlApiKey, readTrmnlDevice } from '../device'
import type { TrmnlDevice } from '../device'

export interface TrmnlSetupAnswer {
  /**
   * Key the device is given, in place of the one the module derives.
   *
   * @remarks An empty string refuses the device.
   */
  apiKey: string
  /** Text shown on the setup screen of the device. */
  message?: string
}

/**
 * Return `true` to accept the device, or a text to accept it with that text on its setup screen.
 * A `TrmnlSetupAnswer` accepts it with a key of your own. Anything else refuses it, an empty string too.
 */
export type TrmnlSetupCallback = (
  event: RequestEvent,
  device: TrmnlDevice,
) => boolean | string | TrmnlSetupAnswer | Promise<boolean | string | TrmnlSetupAnswer>

/**
 * Registration call of the TRMNL firmware.
 * Export it from `server/api/setup.get.ts`: no device can register without that file.
 *
 * The callback decides which devices get a key, and no device gets one without it.
 * The firmware only sends its MAC address, which is not a secret: whoever sends an accepted MAC gets that device's key.
 */
export function defineTrmnlSetupHandler(callback: TrmnlSetupCallback) {
  return defineHandler(async (event) => {
    event.res.headers.set('cache-control', 'no-store')
    const device = await readTrmnlDevice(event)
    if (!device) return { status: 404, message: 'Missing or invalid ID header' }

    const result = typeof callback === 'function' ? await callback(event, device) : false
    const answer = typeof result === 'object' && result ? result : undefined
    const message = typeof result === 'string' ? result : answer?.message
    if (answer && (typeof answer.apiKey !== 'string' || !answer.apiKey)) {
      console.error(
        `[nuxt-trmnl] ${device.id} is refused, the \`apiKey\` of the setup answer is not a non-empty string.`,
      )
      return { status: 404, message: 'Device not registered' }
    }
    if (!answer && result !== true && !message)
      return { status: 404, message: 'Device not registered' }

    return {
      status: 200,
      api_key: answer ? answer.apiKey : await deriveTrmnlApiKey(device.id),
      friendly_id: device.friendlyId,
      image_url: '',
      message: message || 'Device registered',
    }
  })
}
