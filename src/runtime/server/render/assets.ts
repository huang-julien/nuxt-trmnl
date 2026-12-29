// @ts-expect-error resolved by the module: the public assets of the Nitro build
import { baseURL, manifest, readAsset } from '#trmnl/public-assets'
import { useRuntimeConfig } from 'nuxt/server'
import { joinURL } from 'ufo'
import type { ReadAsset } from '../../shared/raster'
import { publicPath } from '../../shared/path'

export const readTrmnlAsset: ReadAsset = async (url) => {
  const id = joinURL(baseURL, publicPath(url, useRuntimeConfig().app.baseURL))
  return manifest[id] ? readAsset(id) : undefined
}
