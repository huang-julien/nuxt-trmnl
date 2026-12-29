// @ts-expect-error resolved by the module: the built `trmnl` environment, or its dev runner
import { renderTrmnlScreenHtml } from '#trmnl/screens'
// @ts-expect-error resolved by the module: `./assets`, or `../dev/assets` in dev
import { readTrmnlAsset } from '#trmnl/assets'
import { createError, useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { TRMNL_ERROR_SCREEN } from '../../shared/error'
import type { TrmnlScreenError } from '../../shared/error'
import { rasterizeTrmnlHtml } from '../../shared/raster'
import type { RasterizeOptions, RenderedTrmnlScreen } from '../../shared/raster'
import { trmnlConfig } from '../device'

export interface RenderTrmnlScreenOptions extends RasterizeOptions {
  /** Props passed to the screen component. */
  props?: Record<string, unknown>
  /** The request the screen is rendered for. The screen's Nuxt app reads it. */
  event: RequestEvent
}

export type { RenderedTrmnlScreen }

// The props of the error screen travel in the image URL, which the firmware limits to about 1000 characters.
const MAX_MESSAGE_LENGTH = 300

/**
 * The image of a screen, `null` when there is no screen of that name.
 * Rejects with a 500 error that carries the message when the screen throws while it renders.
 */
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
  }).catch((error: unknown) => {
    console.error(`[nuxt-trmnl] Screen "${name}" could not be rendered:`, error)
    throw createError({
      status: 500,
      message: `Screen "${name}" could not be rendered: ${error instanceof Error ? error.message : String(error)}`,
      cause: error,
    })
  })) as { html: string; css: string } | null
  if (!rendered) return null

  return rasterizeTrmnlHtml(rendered.html, rendered.css, options, {
    readAsset: readTrmnlAsset,
    onMissing: (url, error) =>
      console.warn(
        `[nuxt-trmnl] Screen "${name}" is drawn without ${url}: ${error instanceof Error ? error.message : String(error)}`,
      ),
  })
}

/**
 * Like `renderTrmnlScreen()`, with the error screen in place of a screen that throws: `screen` and `props` say which was drawn.
 * Rejects with the error of the screen when the `errorScreen` option is off, or when the error screen throws too.
 */
export async function renderTrmnlScreenOrError(
  name: string,
  options: RenderTrmnlScreenOptions,
): Promise<{
  screen: string
  props?: Record<string, unknown>
  image: RenderedTrmnlScreen | null
}> {
  try {
    return { screen: name, props: options.props, image: await renderTrmnlScreen(name, options) }
  } catch (error) {
    if (!trmnlConfig().errorScreen || name === TRMNL_ERROR_SCREEN) throw error

    const props = { screen: name, error: screenError(error) }
    const image = await renderTrmnlScreen(TRMNL_ERROR_SCREEN, { ...options, props }).catch(
      () => null,
    )
    if (!image) throw error
    return { screen: TRMNL_ERROR_SCREEN, props, image }
  }
}

function screenError(error: unknown): TrmnlScreenError {
  // `renderTrmnlScreen()` wraps what the screen threw
  const cause = (error as { cause?: unknown }).cause ?? error
  const { statusCode, status } = cause as { statusCode?: unknown; status?: unknown }
  const code = [statusCode, status].find((value) => typeof value === 'number')
  return {
    message: (cause instanceof Error ? cause.message : String(cause)).slice(0, MAX_MESSAGE_LENGTH),
    ...(code ? { statusCode: code } : {}),
  }
}
