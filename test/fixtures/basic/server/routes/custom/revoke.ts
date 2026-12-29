import { defineHandler, getRequestHeader } from 'nuxt/server'
import { keys } from '../../device-keys'

export default defineHandler((event) => ({
  revoked: keys.delete(getRequestHeader(event, 'id') ?? ''),
}))
