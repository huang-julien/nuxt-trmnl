import { createSSRApp } from 'vue'
import type { Component } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { getTrmnlCss } from './css'
import { rasterizeTrmnlHtml } from './raster'
import type { RasterizeOptions, RenderedTrmnlScreen } from './raster'

export interface RenderTrmnlScreenOptions extends RasterizeOptions {
  /** Props passed to the screen component. */
  props?: Record<string, unknown>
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
  const html = await renderToString(createSSRApp(component, options.props), context)
  return rasterizeTrmnlHtml(html, getTrmnlCss(context.modules), options)
}
