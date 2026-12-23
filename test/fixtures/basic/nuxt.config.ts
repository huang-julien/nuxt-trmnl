import MyModule from '../../../src/module'

export default defineNuxtConfig({
  modules: [
    MyModule,
  ],
  runtimeConfig: {
    appSecret: 'nuxt-trmnl-test-fixture-secret-0123456789',
    trmnl: { cloudApiKey: 'cloud-key' },
  },
  experimental: { viteEnvironmentApi: true },
  trmnl: {
    dashboardToken: 'dashboard-secret',
    imagePath: 'trmnl-images/',
    playlist: ['hello', { screen: 'second', refreshRate: 30 }, { cloud: true }],
  },
})
