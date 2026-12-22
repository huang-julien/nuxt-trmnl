export default defineNuxtConfig({
  modules: ['../src/module', '@nuxtjs/storybook'],
  devtools: { enabled: true },
  compatibilityDate: 'latest',
  experimental: { viteEnvironmentApi: true },
  trmnl: {},
})
