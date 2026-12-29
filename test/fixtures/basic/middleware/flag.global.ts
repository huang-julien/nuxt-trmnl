import { defineNuxtRouteMiddleware, useState } from '#imports'

export default defineNuxtRouteMiddleware(() => {
  useState('flag-middleware', () => import.meta.trmnl)
})
