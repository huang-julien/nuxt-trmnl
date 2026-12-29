import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { setup, url } from '@nuxt/test-utils/e2e'
import { centrePixel } from './utils'

const ID = 'AA:BB:CC:DD:EE:FF'
const token = 'dashboard-secret'

// Outside its base, a built server redirects to the base it was built with: a redirect is a wrong URL here.
const get = (path: string, headers: Record<string, string> = {}) =>
  fetch(new URL(path, url('/')), { headers, redirect: 'manual' })

const served = async (imageUrl: string) => {
  const image = await get(imageUrl)
  return [new URL(imageUrl).pathname, image.status, image.headers.get('content-type')]
}

describe.each([
  ['the Nuxt config', '/trmnl', { nuxtConfig: { app: { baseURL: '/trmnl/' } } }],
  ['the environment', '/runtime', { env: { NUXT_APP_BASE_URL: '/runtime/' } }],
])('an app with a base URL from %s', async (_source, base, options) => {
  await setup({
    rootDir: fileURLToPath(new URL('./fixtures/basic', import.meta.url)),
    ...options,
  })

  it('gives a device an image url under the base', async () => {
    const { api_key } = await (await get(`${base}/api/setup`, { ID })).json()
    const headers = { ID, 'Access-Token': api_key, Model: 'x' }
    const display = await (await get(`${base}/api/display`, headers)).json()
    const path = `${base}/trmnl-images/${display.filename}.png`
    expect(await served(display.image_url)).toEqual([path, 200, 'image/png'])
  })

  it('gives the Redirect plugin an image url under the base', async () => {
    const redirect = await (await get(`${base}/redirect?token=${token}`)).json()
    const path = `${base}/trmnl-images/${redirect.filename}.png`
    expect(await served(redirect.url)).toEqual([path, 200, 'image/png'])
  })

  it('draws a picture of public/', async () => {
    expect(await centrePixel(await get(`${base}/png?screen=image-public`))).toBe('black')
  })
})
