import {
  createError,
  deriveSecret,
  getRequestHeader,
  getRequestHeaders,
  getRequestURL,
  useRuntimeConfig,
  useServerHooks,
} from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { renderTrmnlScreen } from './render'
import type { RenderedTrmnlScreen } from './render'
import { applyTrmnlPlaylist } from './playlist'
import type { TrmnlPlaylistContext, TrmnlPlaylistItem } from './playlist'

export interface TrmnlDevice {
  /** MAC address, from the `ID` header. */
  id: string
  /** Short id the device shows on its setup screen. */
  friendlyId: string
  width: number
  height: number
  model?: string
  firmwareVersion?: string
  batteryVoltage?: number
  rssi?: number
  /** Every header of the request, lower-cased. Empty when an image is rendered again from its URL. */
  headers: Record<string, string>
}

export interface TrmnlDisplayContext {
  device: TrmnlDevice
  /** Screen to render. */
  screen: string
  props?: Record<string, unknown>
  /** Seconds until the device asks again. */
  refreshRate: number
  depth: 1 | 2 | 4
  devicePixelRatio: number
  /** An image served elsewhere, shown in place of `screen`. See `fetchTrmnlCloudScreen`. */
  image?: { url: string; filename: string }
}

export interface TrmnlLogContext {
  device: TrmnlDevice
  logs: Array<Record<string, unknown>>
}

export interface TrmnlServerHooks {
  /** Change `context.playlist` to give a device a playlist of its own. */
  'trmnl:playlist': (context: TrmnlPlaylistContext, event: RequestEvent) => void | Promise<void>
  /** Runs once the playlist has picked a screen: what it sets on `context` wins. */
  'trmnl:display': (context: TrmnlDisplayContext, event: RequestEvent) => void | Promise<void>
  'trmnl:log': (context: TrmnlLogContext, event: RequestEvent) => void | Promise<void>
}

interface TrmnlRuntimeConfig {
  screen?: string
  refreshRate: number
  dashboardToken?: string
  imagePath: string
  playlist?: TrmnlPlaylistItem[]
  cloudApiKey?: string
}

export const trmnlConfig = () =>
  (useRuntimeConfig() as unknown as { trmnl: TrmnlRuntimeConfig }).trmnl

export const trmnlHooks = () =>
  useServerHooks() as unknown as {
    callHook<Name extends keyof TrmnlServerHooks>(
      name: Name,
      ...args: Parameters<TrmnlServerHooks[Name]>
    ): Promise<void> | void
  }

const encoder = new TextEncoder()

export async function sign(purpose: string, value: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(await deriveSecret(`nuxt-trmnl:${purpose}`)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value)))
  return [...signature.subarray(0, 16)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function same(a: string, b: string) {
  let diff = a.length ^ b.length
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1))
  return diff === 0
}

const normalizeId = (id: string) => id.trim().toUpperCase()

const number = (value: string | undefined) => {
  const parsed = Number(value)
  return value !== undefined && value !== '' && Number.isFinite(parsed) ? parsed : undefined
}

export const trmnlApiKey = (id: string) => sign('device', normalizeId(id))

export async function trmnlFriendlyId(id: string) {
  return (await sign('friendly-id', normalizeId(id))).slice(0, 6).toUpperCase()
}

export async function createTrmnlDevice(
  id: string,
  fields: Partial<TrmnlDevice> = {},
): Promise<TrmnlDevice> {
  return {
    width: 800,
    height: 480,
    headers: {},
    ...fields,
    id: normalizeId(id),
    friendlyId: await trmnlFriendlyId(id),
  }
}

/** The device a request comes from, from the headers the firmware sends. `null` without an `ID` header. */
export async function readTrmnlDevice(event: RequestEvent): Promise<TrmnlDevice | null> {
  const id = getRequestHeader(event, 'id')
  if (!id) return null
  return createTrmnlDevice(id, {
    width: number(getRequestHeader(event, 'width')) || 800,
    height: number(getRequestHeader(event, 'height')) || 480,
    model: getRequestHeader(event, 'model'),
    firmwareVersion: getRequestHeader(event, 'fw-version'),
    batteryVoltage: number(getRequestHeader(event, 'battery-voltage')),
    rssi: number(getRequestHeader(event, 'rssi')),
    headers: getRequestHeaders(event),
  })
}

/** Like `readTrmnlDevice`, and `null` as well unless `Access-Token` is the key the setup handler gave this device. */
export async function readTrmnlDeviceWithKey(event: RequestEvent): Promise<TrmnlDevice | null> {
  const device = await readTrmnlDevice(event)
  if (!device) return null
  return same(getRequestHeader(event, 'access-token') || '', await trmnlApiKey(device.id))
    ? device
    : null
}

export async function trmnlImageName(image: RenderedTrmnlScreen) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', image.data))
  return [...hash.subarray(0, 12)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function trmnlImageUrl(event: RequestEvent, filename: string, query: string) {
  const { imagePath } = trmnlConfig()
  if (!imagePath)
    throw createError({
      status: 500,
      statusText: 'nuxt-trmnl: the image route is off (`trmnl.imagePath: false`)',
    })
  const { origin } = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true })
  return `${origin}${imagePath}/${filename}.png?${query}`
}

export interface TrmnlDeviceScreen {
  context: TrmnlDisplayContext
  /** Unset when the hook gave `context.image`. */
  image?: RenderedTrmnlScreen
  /** Content hash: the firmware keeps the image it has when the name does not change. */
  filename: string
}

const rendered = new Map<string, TrmnlDeviceScreen>()
const MAX_RENDERED = 64

export const takeTrmnlDeviceScreen = (id: string, filename: string) => {
  const screen = rendered.get(id)
  return screen?.filename === filename ? screen : undefined
}

/** `advance` moves the device to the next item of its playlist: on for `/api/display`, off to render its image again. */
export async function renderTrmnlDeviceScreen(
  device: TrmnlDevice,
  event: RequestEvent,
  advance = false,
): Promise<TrmnlDeviceScreen | null> {
  const config = trmnlConfig()
  const context: TrmnlDisplayContext = {
    device,
    screen: config.screen || '',
    refreshRate: config.refreshRate,
    depth: 2,
    devicePixelRatio: 1,
  }
  const playlist: TrmnlPlaylistContext = { device, playlist: [...(config.playlist || [])] }
  await trmnlHooks().callHook('trmnl:playlist', playlist, event)
  await applyTrmnlPlaylist(context, playlist.playlist, config, advance)
  await trmnlHooks().callHook('trmnl:display', context, event)
  if (context.image) return { context, filename: context.image.filename }

  const image = await renderTrmnlScreen(context.screen, {
    width: device.width,
    height: device.height,
    depth: context.depth,
    devicePixelRatio: context.devicePixelRatio,
    props: context.props,
    event,
  })
  if (!image) return null

  const screen = { context, image, filename: await trmnlImageName(image) }
  rendered.delete(device.id)
  rendered.set(device.id, screen)
  if (rendered.size > MAX_RENDERED) rendered.delete(rendered.keys().next().value!)
  return screen
}

const IMAGE_URL_LIFETIME = 300

const imagePayload = (device: TrmnlDevice, expires: number) =>
  [device.id, device.width, device.height, device.model || '', expires].join('|')

export async function signTrmnlImageQuery(device: TrmnlDevice) {
  const expires = Math.floor(Date.now() / 1000) + IMAGE_URL_LIFETIME
  const query = new URLSearchParams({
    id: device.id,
    w: String(device.width),
    h: String(device.height),
    exp: String(expires),
  })
  if (device.model) query.set('m', device.model)
  query.set('sig', await sign('image', imagePayload(device, expires)))
  return query.toString()
}

export async function verifyTrmnlImageQuery(
  query: Record<string, unknown>,
): Promise<TrmnlDevice | null> {
  const { id, w, h, m, exp, sig } = query
  if (typeof id !== 'string' || typeof sig !== 'string') return null
  const expires = Number(exp)
  if (!(expires > Date.now() / 1000)) return null
  const device = await createTrmnlDevice(id, {
    width: Number(w),
    height: Number(h),
    model: typeof m === 'string' ? m : undefined,
  })
  return same(sig, await sign('image', imagePayload(device, expires))) ? device : null
}
