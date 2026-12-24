import { defineHandler, useRuntimeConfig } from 'nuxt/server'
// @ts-expect-error internal: the HTML a screen renders to, before it is rasterized
import { renderTrmnlScreenHtml } from '#trmnl/screens'

export default defineHandler(async (event) => {
  const rendered = await renderTrmnlScreenHtml('auto', undefined, {
    event: (event as { '~app'?: unknown })['~app'] ?? event,
    runtimeConfig: useRuntimeConfig(),
    url: '/',
  })
  return rendered.html
})
