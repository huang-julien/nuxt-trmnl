import { defineHandler, getQuery, getRequestURL } from 'nuxt/server'
import { fetchTrmnlCloudScreen } from '#trmnl/server'

export default defineHandler(async (event) => ({
  screen: await fetchTrmnlCloudScreen(String(getQuery(event).key), {
    baseUrl: `${getRequestURL(event).origin}/mock`,
  }),
}))
