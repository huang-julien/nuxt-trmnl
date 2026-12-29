import { createTrmnlApiKey, defineTrmnlSetupHandler } from '#trmnl/server'
import { keys } from '../../device-keys'

export default defineTrmnlSetupHandler((_event, device) => {
  const apiKey = createTrmnlApiKey()
  keys.set(device.id, apiKey)
  return { apiKey }
})
