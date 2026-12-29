import { defineTrmnlLogHandler } from '#trmnl/server'
import { verifyKey } from '../../device-keys'
import { received } from './logs'

export default defineTrmnlLogHandler(
  (_event, _device, logs) => {
    received.push(...logs.map((log) => String(log.message)))
  },
  { verifyKey },
)
