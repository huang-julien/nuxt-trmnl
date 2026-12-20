import { defineMain } from '@storybook-vue/nuxt/node'

export default defineMain({
  stories: ['../stories/**/*.stories.ts'],
  addons: ['@storybook/addon-docs'],
  framework: '@storybook-vue/nuxt',
})
