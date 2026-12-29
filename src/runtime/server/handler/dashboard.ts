import { createError, defineHandler, getValidatedQuery } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { isSameTrmnlApiKey, trmnlConfig } from '../device'
import { signTrmnlScreenImage } from '../render/image'
import { renderTrmnlScreenOrError } from '../render/screen'
import { TrmnlImageResponse } from '../render/TrmnlImageResponse'
import { notFound } from '../schema/common'
import { trmnlDashboardQuerySchema } from '../schema/dashboard'

export interface TrmnlDashboardScreen {
  /** Name of the screen to render. */
  screen: string
  props?: Record<string, unknown>
  /** @default 800 */
  width?: number
  /** @default 480 */
  height?: number
  /** @default 1, the depth every TRMNL firmware decodes */
  depth?: 1 | 2 | 4
  devicePixelRatio?: number
  /** Seconds until the device asks again. Used by the Redirect plugin only. */
  refreshRate?: number
}

/** Return the screen to show, or `false` to refuse the request. */
export type TrmnlDashboardCallback = (
  event: RequestEvent,
) => TrmnlDashboardScreen | false | Promise<TrmnlDashboardScreen | false>

let warned = false

type ResolvedScreen = Required<Omit<TrmnlDashboardScreen, 'props'>> &
  Pick<TrmnlDashboardScreen, 'props'>

async function resolve(
  event: RequestEvent,
  callback: TrmnlDashboardCallback,
): Promise<ResolvedScreen> {
  const { dashboardToken, refreshRate } = trmnlConfig()
  if (!dashboardToken) {
    if (!warned)
      console.warn(
        '[nuxt-trmnl] `trmnl.dashboardToken` is not set (`NUXT_TRMNL_DASHBOARD_TOKEN`): requests from the TRMNL dashboard are refused.',
      )
    warned = true
    throw createError({ status: 404 })
  }
  const { token } = await getValidatedQuery(event, trmnlDashboardQuerySchema, { onError: notFound })

  if (!isSameTrmnlApiKey(token, String(dashboardToken))) throw createError({ status: 404 })

  const result = await callback(event)
  if (!result) throw createError({ status: 404 })
  return {
    width: 800,
    height: 480,
    depth: 1,
    devicePixelRatio: 1,
    refreshRate,
    ...result,
  }
}

const render = (options: ResolvedScreen, event: RequestEvent) =>
  renderTrmnlScreenOrError(options.screen, { ...options, event })

/**
 * The image of a screen, for the URL of TRMNL's Alias plugin: `https://<host>/<route>?token=<trmnl.dashboardToken>`.
 */
export function defineTrmnlAliasHandler(callback: TrmnlDashboardCallback) {
  return defineHandler(async (event) => {
    const { image } = await render(await resolve(event, callback), event)
    if (!image) throw createError({ status: 404 })
    return new TrmnlImageResponse(image)
  })
}

const URL_LIFETIME = 24 * 60 * 60

/**
 * The JSON TRMNL's Redirect plugin polls: `https://<host>/<route>?token=<trmnl.dashboardToken>`.
 * The image URL it answers with is signed and expires after a day.
 */
export function defineTrmnlRedirectHandler(callback: TrmnlDashboardCallback) {
  return defineHandler(async (event) => {
    const options = await resolve(event, callback)
    const { image, screen, props } = await render(options, event)
    if (!image) throw createError({ status: 404 })

    const { filename, url } = await signTrmnlScreenImage(
      event,
      image,
      { ...options, screen, props },
      URL_LIFETIME,
    )
    if (!url)
      throw createError({
        status: 500,
        statusText: 'The props of this screen do not fit in an image URL',
      })
    return { filename, url, refresh_rate: options.refreshRate }
  })
}
