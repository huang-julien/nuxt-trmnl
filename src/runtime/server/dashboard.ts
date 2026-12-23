import { createError, defineHandler, getQuery } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { same, sign, trmnlConfig, trmnlImageName, trmnlImageUrl } from './device'
import { renderTrmnlScreen } from './render'
import type { RenderedTrmnlScreen } from './render'
import { trmnlImageResponse } from './response'

export interface TrmnlDashboardScreen {
  /** @default the module's `screen` option */
  screen?: string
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

/** Return `false` to refuse the request. */
export type TrmnlDashboardCallback = (
  event: RequestEvent,
) => TrmnlDashboardScreen | false | void | Promise<TrmnlDashboardScreen | false | void>

let warned = false

type ResolvedScreen = Required<Omit<TrmnlDashboardScreen, 'props'>> &
  Pick<TrmnlDashboardScreen, 'props'>

async function resolve(
  event: RequestEvent,
  callback?: TrmnlDashboardCallback,
): Promise<ResolvedScreen> {
  const { dashboardToken, screen, refreshRate } = trmnlConfig()
  if (!dashboardToken) {
    if (!warned)
      console.warn(
        '[nuxt-trmnl] `trmnl.dashboardToken` is not set (`NUXT_TRMNL_DASHBOARD_TOKEN`): requests from the TRMNL dashboard are refused.',
      )
    warned = true
    throw createError({ status: 404 })
  }
  const { token } = getQuery(event)
  if (typeof token !== 'string' || !same(token, dashboardToken)) throw createError({ status: 404 })

  const result = await callback?.(event)
  if (result === false) throw createError({ status: 404 })
  return {
    width: 800,
    height: 480,
    depth: 1,
    devicePixelRatio: 1,
    refreshRate,
    ...result,
    screen: result?.screen || screen || '',
  }
}

const render = (options: ResolvedScreen, event: RequestEvent) =>
  renderTrmnlScreen(options.screen, { ...options, event })

/**
 * The image of a screen, for the URL of TRMNL's Alias plugin: `https://<host>/<route>?token=<trmnl.dashboardToken>`.
 */
export function defineTrmnlAliasHandler(callback?: TrmnlDashboardCallback) {
  return defineHandler(async (event) => {
    const image = await render(await resolve(event, callback), event)
    if (!image) throw createError({ status: 404 })
    return trmnlImageResponse(image)
  })
}

const URL_LIFETIME = 24 * 60 * 60
// The firmware keeps the image URL in a 1024-byte buffer.
const MAX_URL_LENGTH = 1000

const payload = (query: URLSearchParams) =>
  [...query]
    .filter(([name]) => name !== 'sig')
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map((pair) => pair.join('='))
    .join('&')

/**
 * The JSON TRMNL's Redirect plugin polls: `https://<host>/<route>?token=<trmnl.dashboardToken>`.
 * The image URL it answers with is signed and expires after a day.
 */
export function defineTrmnlRedirectHandler(callback?: TrmnlDashboardCallback) {
  return defineHandler(async (event) => {
    const options = await resolve(event, callback)
    const image = await render(options, event)
    if (!image) throw createError({ status: 404 })

    const filename = await trmnlImageName(image)
    const query = new URLSearchParams({
      s: options.screen,
      w: String(options.width),
      h: String(options.height),
      d: String(options.depth),
      r: String(options.devicePixelRatio),
      exp: String(Math.floor(Date.now() / 1000) + URL_LIFETIME),
    })
    if (options.props) query.set('p', JSON.stringify(options.props))
    query.set('sig', await sign('screen', payload(query)))

    const url = trmnlImageUrl(event, filename, query.toString())
    if (url.length > MAX_URL_LENGTH)
      throw createError({
        status: 500,
        statusText: 'The props of this screen do not fit in an image URL',
      })
    return { filename, url, refresh_rate: options.refreshRate }
  })
}

export async function renderTrmnlSignedScreen(
  values: Record<string, unknown>,
  event: RequestEvent,
): Promise<RenderedTrmnlScreen | null> {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(values)) {
    if (typeof value !== 'string') return null
    query.set(name, value)
  }
  if (!(Number(query.get('exp')) > Date.now() / 1000)) return null
  if (!same(query.get('sig') || '', await sign('screen', payload(query)))) return null

  const depth = Number(query.get('d'))
  return renderTrmnlScreen(query.get('s')!, {
    width: Number(query.get('w')),
    height: Number(query.get('h')),
    depth: depth === 2 || depth === 4 ? depth : 1,
    devicePixelRatio: Number(query.get('r')),
    props: query.has('p') ? JSON.parse(query.get('p')!) : undefined,
    event,
  })
}
