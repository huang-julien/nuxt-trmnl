import MyModule from '../../../../src/module'

export default defineNuxtConfig({
  extends: [process.env.TRMNL_TEST_LAYER || '../base', '../other'],
  modules: [MyModule],
  runtimeConfig: { appSecret: 'nuxt-trmnl-test-fixture-secret-0123456789' },
  experimental: { viteEnvironmentApi: true },
  trmnl: { dir: 'screens', dashboardToken: 'dashboard-secret' },
})
