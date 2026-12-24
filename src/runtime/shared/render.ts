import { createSSRApp } from 'vue'
import type { Component } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { getTrmnlCss } from './css'
import { TRMNL_VIEW_KEY } from './view'
import type { TrmnlScreenView, TrmnlView } from './view'
import { rasterizeTrmnlHtml } from './raster'
import type { RasterizeOptions, RenderedTrmnlScreen } from './raster'

export interface RenderTrmnlScreenOptions extends RasterizeOptions {
  /** Props passed to the screen component. */
  props?: Record<string, unknown>
  /** What `useTrmnlView()` answers in the screen, to preview it as a part of another screen. @default 'full' */
  view?: TrmnlView
}

export type { RenderedTrmnlScreen }

/**
 * Render a screen component to an e-ink PNG, in a browser (Storybook).
 * On the server, screens are rendered through the `trmnl` Vite environment instead.
 */
export async function renderTrmnlComponent(
  component: Component,
  options: RenderTrmnlScreenOptions = {},
): Promise<RenderedTrmnlScreen> {
  const context: { modules?: Set<string> } = {}
  const { width = 800, height = 480, devicePixelRatio = 1 } = options
  const app = createSSRApp(component, options.props)
  app.provide<TrmnlScreenView>(TRMNL_VIEW_KEY, {
    view: options.view || 'full',
    width: width / devicePixelRatio,
    height: height / devicePixelRatio,
  })
  const html = await renderToString(app, context)
  return rasterizeTrmnlHtml(html, getTrmnlCss(context.modules), options)
}
