import { defineHandler, getRequestHeader } from 'nuxt/server'
import { deriveTrmnlApiKey } from '#trmnl/server'

export default defineHandler(async (event) => ({
  key: await deriveTrmnlApiKey(getRequestHeader(event, 'id') ?? ''),
}))
