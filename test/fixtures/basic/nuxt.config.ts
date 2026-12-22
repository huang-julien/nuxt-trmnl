import MyModule from '../../../src/module'

export default defineNuxtConfig({
  modules: [
    MyModule,
  ],
  experimental: { viteEnvironmentApi: true },
})
