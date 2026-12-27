import { getQuery } from 'nuxt/server'
import { defineTrmnlRedirectHandler } from '#trmnl/server'

export default defineTrmnlRedirectHandler((event) => {
  const { refuse, screen } = getQuery(event)
  if (refuse) return false
  return { screen: String(screen || 'hello'), width: 400, height: 300, refreshRate: 120 }
})
