import { defineNuxtPlugin, useState } from '#imports'

export default defineNuxtPlugin(() => {
  useState('flag-plugin', () => (import.meta.trmnl ? 'IN_SCREEN_MARKER' : 'IN_APP_MARKER'))
})
