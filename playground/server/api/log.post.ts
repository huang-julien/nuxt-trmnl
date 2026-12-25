import { defineTrmnlLogHandler } from '#trmnl/server'

export default defineTrmnlLogHandler((_event, device, logs) => {
  console.log(`[trmnl] ${device.id}`, logs)
})
