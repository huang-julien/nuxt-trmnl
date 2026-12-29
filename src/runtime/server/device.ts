import {
  createError,
  deriveSecret,
  getRequestHeader,
  getRequestHeaders,
  getRequestURL,
  useRuntimeConfig,
} from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { joinURL } from 'ufo'
import { getRandomValues, subtle } from 'uncrypto'
import { isTrmnlSide } from '../shared/size'
import type { RenderedTrmnlScreen } from './render/screen'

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

/**
 * @return {boolean | Promise<boolean>} Whether the key is valid.
 */
export type TrmnlVerifyKeyCallback = (
  event: RequestEvent,
  device: TrmnlDevice,
  key: string,
) => boolean | Promise<boolean>

export interface TrmnlDeviceKeyOptions {
  /** Checks the key a device sends, in place of the key the module derives. */
  verifyKey?: TrmnlVerifyKeyCallback
}

interface TrmnlRuntimeConfig {
  refreshRate: number
  dashboardToken?: string
  imagePath: string
  cloudApiKey?: string
  errorScreen: boolean
}

export const trmnlConfig = () =>
  (useRuntimeConfig() as unknown as { trmnl: TrmnlRuntimeConfig }).trmnl

const encoder = new TextEncoder()

export async function sign(purpose: string, value: string) {
  const key = await subtle.importKey(
    'raw',
    encoder.encode(await deriveSecret(`nuxt-trmnl:${purpose}`)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = new Uint8Array(await subtle.sign('HMAC', key, encoder.encode(value)))
  return [...signature.subarray(0, 16)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Whether a secret that was sent is the one expected, in a time that does not depend on where they differ. */
export function isSameTrmnlApiKey(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false
  let diff = a.length ^ b.length
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1))
  return diff === 0
}

/** A random device key, to store and give to a device from the setup handler. */
export function createTrmnlApiKey(): string {
  const bytes = getRandomValues(new Uint8Array(16))
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

const normalizeId = (id: string) => id.trim().toUpperCase()

const MAC = /^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/

const number = (value: string | undefined) => {
  const parsed = Number(value)
  return value !== undefined && value !== '' && Number.isFinite(parsed) ? parsed : undefined
}

// A size the module does not render is not the device's: the firmware sends its panel's, in whole pixels.
const side = (value: string | undefined, fallback: number) => {
  const parsed = number(value)
  return isTrmnlSide(parsed) ? parsed : fallback
}

/** The key the module derives for a device, from its MAC address and `NUXT_APP_SECRET`. */
export function deriveTrmnlApiKey(id: string): Promise<string> {
  return sign('device', normalizeId(id))
}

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

/**
 * The device a request comes from, from the headers the firmware sends.
 * `null` unless the `ID` header is a MAC address, like `AA:BB:CC:DD:EE:FF`.
 */
export async function readTrmnlDevice(event: RequestEvent): Promise<TrmnlDevice | null> {
  const id = getRequestHeader(event, 'id')
  if (!id || !MAC.test(normalizeId(id))) return null
  return createTrmnlDevice(id, {
    width: side(getRequestHeader(event, 'width'), 800),
    height: side(getRequestHeader(event, 'height'), 480),
    model: getRequestHeader(event, 'model'),
    firmwareVersion: getRequestHeader(event, 'fw-version'),
    batteryVoltage: number(getRequestHeader(event, 'battery-voltage')),
    rssi: number(getRequestHeader(event, 'rssi')),
    headers: getRequestHeaders(event),
  })
}

/**
 * Like `readTrmnlDevice`, and `null` as well unless `Access-Token` is the key of this device:
 * the one `verifyKey` accepts, or the derived one without it.
 */
export async function readTrmnlDeviceWithKey(
  event: RequestEvent,
  verifyKey?: TrmnlVerifyKeyCallback,
): Promise<TrmnlDevice | null> {
  const device = await readTrmnlDevice(event)
  const key = getRequestHeader(event, 'access-token')
  if (!device || !key) return null
  if (!verifyKey) return isSameTrmnlApiKey(key, await deriveTrmnlApiKey(device.id)) ? device : null

  try {
    return (await verifyKey(event, device, key)) === true ? device : null
  } catch (error) {
    console.error(
      `[nuxt-trmnl] ${device.id} is refused, \`verifyKey\` failed: ${error instanceof Error ? error.message : error}`,
    )
    return null
  }
}

export async function trmnlImageName(image: RenderedTrmnlScreen) {
  const hash = new Uint8Array(await subtle.digest('SHA-256', image.data))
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
  const { baseURL } = useRuntimeConfig().app
  return `${joinURL(origin, baseURL, imagePath, `${filename}.png`)}?${query}`
}
