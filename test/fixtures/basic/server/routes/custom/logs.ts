import { defineHandler } from 'nuxt/server'

export const received: string[] = []

export default defineHandler(() => received)
