import { createSSRApp } from 'vue'
import type { Component } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createHead } from '@unhead/vue/server'
import { applyPlugins, createNuxtApp } from '#app/nuxt'
// @ts-ignore virtual file, which only some TypeScript projects resolve
import '#build/css'
// @ts-expect-error virtual file
import plugins from '#build/plugins'
// @ts-expect-error virtual file
import { screens } from 'virtual:nuxt-trmnl/screens'
import { getTrmnlCss } from '../shared/css'
import { TRMNL_VIEW_KEY } from '../shared/view'
import type { TrmnlScreenView } from '../shared/view'
import type { NuxtSSRContext } from '#app/nuxt'
export const screenNames = Object.keys(screens)

export interface ScreenRequest {
  event: NuxtSSRContext['event']
  runtimeConfig: NuxtSSRContext['runtimeConfig']
  url: string
  view?: TrmnlScreenView
}

export async function renderTrmnlScreenHtml(
  name: string,
  props: Record<string, unknown> | undefined,
  request: ScreenRequest,
) {
  const load = (screens as Record<string, () => Promise<{ default: Component }>>)[name]
  if (!load) return null

  const ssrContext: NuxtSSRContext = {
    url: request.url,
    event: request.event,
    runtimeConfig: request.runtimeConfig,
    noSSR: false,
    head: createHead(),
    error: false,
    nuxt: undefined as unknown as NuxtSSRContext['nuxt'],
    payload: {},
    '~payloadReducers': Object.create(null),
    '~captureError': () => {},
    modules: new Set<string>(),
  }

  const vueApp = createSSRApp((await load()).default, props)
  if (request.view) vueApp.provide(TRMNL_VIEW_KEY, request.view)
  const nuxt = createNuxtApp({ vueApp, ssrContext })
  await applyPlugins(nuxt, plugins)
  await nuxt.hooks.callHook('app:created', vueApp)

  const html = await renderToString(vueApp, ssrContext)
  return { html, css: getTrmnlCss(ssrContext.modules!) }
}
