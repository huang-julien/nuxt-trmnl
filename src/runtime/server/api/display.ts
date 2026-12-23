import { defineHandler } from 'nuxt/server'
import {
  readTrmnlDeviceWithKey,
  renderTrmnlDeviceScreen,
  signTrmnlImageQuery,
  trmnlConfig,
  trmnlImageUrl,
} from '../device'

export default defineHandler(async (event) => {
  const device = await readTrmnlDeviceWithKey(event)
  // 202 is "not registered" to the firmware. 500 would make it erase its Wi-Fi settings.
  if (!device) return { status: 202 }

  const screen = await renderTrmnlDeviceScreen(device, event, true)
  if (!screen) {
    console.error(
      `[nuxt-trmnl] No screen to show on ${device.id}. Set \`trmnl.screen\`, \`trmnl.playlist\` or \`context.screen\` in a \`trmnl:display\` hook.`,
    )
    return { status: 0, refresh_rate: trmnlConfig().refreshRate }
  }

  return {
    status: 0,
    image_url:
      screen.context.image?.url ||
      trmnlImageUrl(event, screen.filename, await signTrmnlImageQuery(device)),
    filename: screen.filename,
    refresh_rate: screen.context.refreshRate,
    update_firmware: false,
    reset_firmware: false,
  }
})
