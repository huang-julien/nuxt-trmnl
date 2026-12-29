import { defineTrmnlDisplayHandler } from '#trmnl/server'
import { verifyKey } from '../../device-keys'

export default defineTrmnlDisplayHandler(() => 'hello', { verifyKey })
