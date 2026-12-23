import { getQuery } from 'nuxt/server'
import { defineTrmnlRedirectHandler } from '#trmnl/server'

export default defineTrmnlRedirectHandler((event) =>
  getQuery(event).refuse ? false : { width: 400, height: 300, refreshRate: 120 },
)
