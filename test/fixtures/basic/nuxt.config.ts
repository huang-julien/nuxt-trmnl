import MyModule from '../../../src/module'

export default defineNuxtConfig({
  modules: [MyModule],
  css: ['~/assets/global.css'],
  runtimeConfig: {
    appSecret: 'nuxt-trmnl-test-fixture-secret-0123456789',
    trmnl: { cloudApiKey: 'cloud-key' },
  },
  experimental: { viteEnvironmentApi: true },
  trmnl: {
    dashboardToken: 'dashboard-secret',
    imagePath: 'trmnl-images/',
  },
})
