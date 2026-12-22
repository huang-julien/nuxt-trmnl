import { defineTrmnlSetupHandler } from '#trmnl/server'

export default defineTrmnlSetupHandler((_event, device) => device.id !== '00:00:00:00:00:00')
