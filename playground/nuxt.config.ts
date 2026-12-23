export default defineNuxtConfig({
  modules: ['../src/module', '@nuxtjs/storybook'],
  devtools: { enabled: true },
  compatibilityDate: 'latest',
  experimental: { viteEnvironmentApi: true },
  trmnl: {
    // The device goes through these, one per poll. The cloud slot is skipped until
    // NUXT_TRMNL_CLOUD_API_KEY holds the API key of the device on trmnl.com (Devices > Edit > Developer perks).
    playlist: ['weather', { cloud: true }],
  },
})
