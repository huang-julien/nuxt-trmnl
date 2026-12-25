import { defineTrmnlLogHandler } from '#trmnl/server'
import { received } from '../routes/logs'

export default defineTrmnlLogHandler((_event, device, logs) => {
  received.push(`${device.id} ${logs.length}`)
})
