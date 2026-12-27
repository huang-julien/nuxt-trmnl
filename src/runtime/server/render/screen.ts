// @ts-expect-error resolved by the module: the built `trmnl` environment, or its dev runner
import { renderTrmnlScreenHtml } from '#trmnl/screens'
import { useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { rasterizeTrmnlHtml } from '../../shared/raster'
import type { RasterizeOptions, RenderedTrmnlScreen } from '../../shared/raster'

export interface RenderTrmnlScreenOptions extends RasterizeOptions {
  /** Props passed to the screen component. */
  props?: Record<string, unknown>
  /** The request the screen is rendered for. The screen's Nuxt app reads it. */
  event: RequestEvent
}

export type { RenderedTrmnlScreen }

export async function renderTrmnlScreen(
  name: string,
  options: RenderTrmnlScreenOptions,
): Promise<RenderedTrmnlScreen | null> {
  const { width = 800, height = 480, devicePixelRatio = 1 } = options
  const rendered = (await renderTrmnlScreenHtml(name, options.props, {
    // the event as the Vue app expects it, like Nuxt's own renderer passes it
    event: (options.event as { '~app'?: unknown })['~app'] ?? options.event,
    runtimeConfig: useRuntimeConfig(),
    url: '/',
    // what `useTrmnlView()` answers in the screen
    view: { view: 'full', width: width / devicePixelRatio, height: height / devicePixelRatio },
  })) as { html: string; css: string } | null
  if (!rendered) return null

  return rasterizeTrmnlHtml(rendered.html, rendered.css, options)
}
