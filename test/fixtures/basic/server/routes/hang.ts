import { defineHandler } from 'nuxt/server'

// A host that accepts the request and does not answer in time.
export default defineHandler(() => new Promise((resolve) => setTimeout(resolve, 20_000, '')))
