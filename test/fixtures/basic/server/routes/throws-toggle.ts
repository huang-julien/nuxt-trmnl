import { defineHandler, getQuery } from 'nuxt/server'

// Makes the `throws-toggle` screen throw, or render again.
export default defineHandler((event) => {
  ;(globalThis as { trmnlThrows?: boolean }).trmnlThrows = Boolean(getQuery(event).on)
  return { ok: true }
})
