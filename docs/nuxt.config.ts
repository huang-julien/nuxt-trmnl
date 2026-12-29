const { NUXT_SITE_URL, NUXT_APP_BASE_URL = '/' } = process.env

export default defineNuxtConfig({
  extends: ['docus'],
  site: {
    name: 'nuxt-trmnl',
  },
  // `site.url` cannot hold the base URL, and nuxt-llms does not add it
  llms: {
    domain: NUXT_SITE_URL && `${NUXT_SITE_URL}${NUXT_APP_BASE_URL}`,
  },
  // Neither works in a static export under a base URL
  mcp: { enabled: false },
  robots: { robotsTxt: false },
})
