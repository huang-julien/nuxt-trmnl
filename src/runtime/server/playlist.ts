import { fetchTrmnlCloudScreen } from './cloud'
import { trmnlConfig } from './device'
import type { TrmnlDevice } from './device'
import type { TrmnlDisplayScreen } from './handler/display'

export interface TrmnlPlaylistScreen {
  /** Name of a screen of the `dir` directory. */
  screen: string
  props?: Record<string, unknown>
  /** Seconds this screen stays on the device. @default the module's `refreshRate` option */
  refreshRate?: number
  depth?: 1 | 2 | 4
  devicePixelRatio?: number
}

/**
 * A screen from the TRMNL playlist, which can be a local screen or a cloud screen.
 */
export interface TrmnlPlaylistCloud {
  /**
   * The next screen of the playlist of a device on the TRMNL dashboard.
   * `true` reads it with the module's `cloudApiKey` option or `runtimeConfig.trmnl.cloudApiKey` (`NUXT_TRMNL_CLOUD_API_KEY`), a string is the API key of another device.
   */
  cloud: true | string
  /** @default 'https://trmnl.com' */
  baseUrl?: string
}

/** A screen name, a screen with its props, or a slot for the screens of a TRMNL dashboard. */
export type TrmnlPlaylistItem = string | TrmnlPlaylistScreen | TrmnlPlaylistCloud

interface PlaylistConfig {
  refreshRate: number
  cloudApiKey?: string
}

/** Where the position of each device is kept. `useStorage()` has this shape, and so has any object with these two functions. */
export interface TrmnlPlaylistStorage {
  getItem: (key: string) => unknown
  setItem: (key: string, value: number) => unknown
}

export interface TrmnlPlaylistOptions {
  /**
   * Storage for keeping track of the current item each device is showing.
   */
  storage?: TrmnlPlaylistStorage
}

let warned = false

const isCloud = (item: TrmnlPlaylistItem): item is TrmnlPlaylistCloud =>
  typeof item === 'object' && 'cloud' in item

function clockIndex(items: TrmnlPlaylistItem[], config: PlaylistConfig) {
  const rates = items.map(
    (item) =>
      (typeof item === 'object' && !isCloud(item) && item.refreshRate) || config.refreshRate || 900,
  )
  let time = (Date.now() / 1000) % rates.reduce((sum, rate) => sum + rate, 0)
  return Math.max(
    0,
    rates.findIndex((rate) => (time -= rate) < 0),
  )
}

async function resolve(
  item: TrmnlPlaylistItem,
  config: PlaylistConfig,
): Promise<TrmnlDisplayScreen | null> {
  if (typeof item === 'string') return { screen: item }
  if (!isCloud(item)) return item

  const apiKey = item.cloud === true ? config.cloudApiKey : item.cloud
  if (!apiKey) {
    if (!warned)
      console.warn(
        '[nuxt-trmnl] `trmnl.cloudApiKey` is not set (`NUXT_TRMNL_CLOUD_API_KEY`): `{ cloud: true }` playlist items are skipped.',
      )
    warned = true
    return null
  }
  const cloud = await fetchTrmnlCloudScreen(apiKey, { advance: true, baseUrl: item.baseUrl }).catch(
    () => null,
  )
  if (!cloud) return null
  return {
    image: { url: cloud.url, filename: cloud.filename },
    refreshRate: cloud.refreshRate,
  }
}

/**
 * The item of `items` this device shows now: return it from a `defineTrmnlDisplayHandler()` callback.
 * With `options.storage` it is the one after the last this device got, otherwise the one the clock points at.
 * Cloud items with nothing to show are skipped. `undefined` when no item can be shown.
 */
export async function nextTrmnlPlaylistScreen(
  device: TrmnlDevice,
  items: TrmnlPlaylistItem[],
  options: TrmnlPlaylistOptions = {},
): Promise<TrmnlDisplayScreen | undefined> {
  if (!items.length) return

  const config = trmnlConfig()
  const { storage } = options

  const key = `playlist:${device.id.replace(/[^0-9A-Za-z]/g, '')}`
  const last = storage ? Number((await storage.getItem(key)) ?? Number.NaN) : Number.NaN
  let index = Number.isInteger(last) ? (last + 1) % items.length : clockIndex(items, config)

  for (let tries = 0; tries < items.length; tries++, index = (index + 1) % items.length) {
    const screen = await resolve(items[index]!, config)
    if (!screen) continue
    await storage?.setItem(key, index)
    return screen
  }
}
