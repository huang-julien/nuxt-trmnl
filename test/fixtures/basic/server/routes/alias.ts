import { getQuery } from 'nuxt/server'
import { defineTrmnlAliasHandler } from '#trmnl/server'

export default defineTrmnlAliasHandler((event) => ({
  screen: String(getQuery(event).screen || 'hello'),
}))
