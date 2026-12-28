// @ts-expect-error resolved by the module: the public assets of the Nitro build
import { getAsset, readAsset } from '#trmnl/public-assets'
import { useRuntimeConfig } from 'nuxt/server'
import type { ReadAsset } from '../../shared/raster'
import { publicPath } from '../../shared/path'

export const readTrmnlAsset: ReadAsset = async (url) => {
  const path = publicPath(url, useRuntimeConfig().app.baseURL)
  return getAsset(path) ? readAsset(path) : undefined
}
