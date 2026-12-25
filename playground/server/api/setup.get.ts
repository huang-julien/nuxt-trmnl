import { defineTrmnlSetupHandler } from '#trmnl/server'

// The playground accepts every device. Do not do this on a server others can reach.
export default defineTrmnlSetupHandler(() => true)
