import MyModule from '../../../src/module'

export default defineNuxtConfig({
  modules: [
    MyModule,
  ],
  runtimeConfig: { appSecret: 'nuxt-trmnl-test-fixture-secret-0123456789' },
  trmnl: { dashboardToken: 'dashboard-secret' },
  experimental: { viteEnvironmentApi: true },
})
