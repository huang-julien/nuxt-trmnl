import { defineHandler } from 'nuxt/server'

export default defineHandler(() => ({ trmnl: import.meta.trmnl }))
