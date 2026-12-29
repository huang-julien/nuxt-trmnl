import { defineHandler } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { readTrmnlDeviceWithKey, trmnlConfig } from '../device'
import type { TrmnlDevice, TrmnlDeviceKeyOptions } from '../device'
import { signTrmnlScreenImage } from '../render/image'
import { renderTrmnlScreenOrError } from '../render/screen'

export interface TrmnlDisplayScreen {
  /** Screen to render. Needed unless `image` is set. */
  screen?: string
  props?: Record<string, unknown>
  /** Seconds until the device asks again. @default the module's `refreshRate` option */
  refreshRate?: number
  /** @default 2 */
  depth?: 1 | 2 | 4
  /** @default 1 */
  devicePixelRatio?: number
  /** An image served elsewhere, shown in place of `screen`. See `fetchTrmnlCloudScreen`. */
  image?: { url: string; filename: string }
}

/**
 * Return what the device shows: a screen name or a `TrmnlDisplayScreen`. `false` answers that the device is not registered.
 * A device keeps the image it has when nothing is returned.
 */
export type TrmnlDisplayCallback = (
  event: RequestEvent,
  device: TrmnlDevice,
) =>
  | TrmnlDisplayScreen
  | string
  | false
  | void
  | Promise<TrmnlDisplayScreen | string | false | void>

const IMAGE_URL_LIFETIME = 300

/**
 * The call the TRMNL firmware makes for its next image.
 * Export it from `server/api/display.get.ts`. The callback picks the screen each device shows.
 */
export function defineTrmnlDisplayHandler(
  callback: TrmnlDisplayCallback,
  { verifyKey }: TrmnlDeviceKeyOptions = {},
) {
  return defineHandler(async (event) => {
    const device = await readTrmnlDeviceWithKey(event, verifyKey)
    // 202 is "not registered" to the firmware. 500 would make it erase its Wi-Fi settings.
    if (!device) return { status: 202 }

    const result = await callback(event, device)
    if (result === false) return { status: 202 }

    const config = trmnlConfig()
    const options: TrmnlDisplayScreen & { depth: 1 | 2 | 4; devicePixelRatio: number } = {
      depth: 2,
      devicePixelRatio: 1,
      ...(typeof result === 'string' ? { screen: result } : result),
    }
    const refreshRate = options.refreshRate || config.refreshRate
    const answer = (image_url: string, filename: string) => ({
      status: 0,
      image_url,
      filename,
      refresh_rate: refreshRate,
      update_firmware: false,
      reset_firmware: false,
    })
    if (options.image) return answer(options.image.url, options.image.filename)

    const asked = { ...options, screen: options.screen || '', ...size(device) }
    const rendered = await renderTrmnlScreenOrError(asked.screen, { ...asked, event }).catch(
      (error: unknown) => {
        console.error(
          `[nuxt-trmnl] ${device.id} keeps the image it has, screen "${asked.screen}" failed: ${error instanceof Error ? error.message : error}`,
        )
        return null
      },
    )

    if (!rendered) return { status: 0, refresh_rate: refreshRate }
    if (rendered.screen !== asked.screen)
      console.error(
        `[nuxt-trmnl] ${device.id} is sent the error screen, screen "${asked.screen}" failed.`,
      )

    const screen = { ...asked, screen: rendered.screen, props: rendered.props }
    const { image } = rendered
    if (!image) {
      console.error(
        `[nuxt-trmnl] No screen "${screen.screen}" to show on ${device.id}. Return the name of a screen of the screens directory from the \`defineTrmnlDisplayHandler()\` callback.`,
      )
      return { status: 0, refresh_rate: refreshRate }
    }

    // The name is a content hash: the firmware keeps the image it has when the name does not change.
    const { filename, url } = await signTrmnlScreenImage(event, image, screen, IMAGE_URL_LIFETIME)
    if (!url) {
      console.error(
        `[nuxt-trmnl] The props of screen "${screen.screen}" do not fit in an image URL.`,
      )
      return { status: 0, refresh_rate: refreshRate }
    }
    return answer(url, filename)
  })
}

const size = (device: TrmnlDevice) => ({ width: device.width, height: device.height })
