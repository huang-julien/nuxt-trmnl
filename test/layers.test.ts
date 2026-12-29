import { cp, readFile, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, it, expect } from 'vitest'
import { setup, fetch, useTestContext } from '@nuxt/test-utils/e2e'
import { centrePixel } from './utils'

const rootDir = fileURLToPath(new URL('./fixtures/layers/app', import.meta.url))
const layerDir = fileURLToPath(new URL('./fixtures/layers/base', import.meta.url))
const packageDir = `${rootDir}/node_modules/layers-base`

describe.each([
  { layer: 'outside the app', dev: false },
  { layer: 'outside the app', dev: true },
  { layer: 'in node_modules', dev: false },
  { layer: 'in node_modules', dev: true },
])('screens of a layer $layer, dev: $dev', async ({ layer, dev }) => {
  const isPackage = layer === 'in node_modules'
  beforeAll(async () => {
    if (!isPackage) return
    await cp(layerDir, packageDir, { recursive: true })
    process.env.TRMNL_TEST_LAYER = 'layers-base'
  })
  afterAll(async () => {
    delete process.env.TRMNL_TEST_LAYER
    await rm(packageDir, { recursive: true, force: true })
  })
  await setup({ rootDir, dev })
  // test-utils also runs a dev Nuxt in this process: both would write the same Nitro output on a change
  beforeAll(() => (dev ? useTestContext().nuxt!.close() : undefined))

  const centre = async (screen: string) =>
    centrePixel(await fetch(dev ? `/__trmnl__/${screen}.png` : `/screen?name=${screen}`))
  const text = async (screen: string) => {
    const url = dev ? `/__trmnl__/${screen}.html` : `/screen?name=${screen}&html=1`
    return (await (await fetch(url)).text()).replace(/<!--.*?-->/g, '')
  }

  it('gives a layer screen the server utils, components and shared files', async () => {
    expect(await text('uses')).toContain('LABEL[LAYER_GREETING LAYER_LABEL APP_LABEL]')
  })

  it('gives a layer screen the server util of the app over the one of the layer', async () => {
    expect(await text('duplicated')).toContain('DUPLICATED[1]')
    const types = `${useTestContext().nuxt!.options.buildDir}/types/trmnl-server-imports.d.ts`
    const [, from] = /getDuplicated: .*import\('(.*)'\)/.exec(await readFile(types, 'utf8'))!
    expect(resolve(types, '..', from!)).toBe(resolve(rootDir, 'server/utils/duplicated'))
  })

  it.each(['css-block', 'css-imported', 'image', 'image-css'])('draws %s', async (screen) => {
    expect(await centre(screen)).toBe('black')
  })

  it('draws the screen of the app over the one of the layer', async () => {
    expect(await text('overridden')).toContain('OVERRIDDEN[app]')
    expect(await centre('overridden')).toBe('black')
  })

  it('reads the directory a layer sets, after the layers before it', async () => {
    expect(await text('other')).toContain('OTHER[layer]')
    expect(await text('swapped')).toContain('SWAPPED[layer]')
  })

  it('draws a layer screen in an app screen with <TrmnlScreen>', async () => {
    expect(await text('embed')).toContain('CSS_BLOCK_MARKER')
    expect(await centre('embed')).toBe('black')
  })

  it('uses the error screen of the layer', async () => {
    const response = await fetch('/alias?token=dashboard-secret&screen=throws')
    expect(await centrePixel(response)).toBe('black')
  })

  it.runIf(dev)('follows an override that is added and removed', { timeout: 30_000 }, async () => {
    const file = `${rootDir}/screens/swapped.vue`
    expect(await text('swapped')).toContain('SWAPPED[layer]')
    try {
      await writeFile(file, '<template><div>SWAPPED[app]</div></template>\n')
      await expect.poll(() => text('swapped'), { timeout: 10_000 }).toContain('SWAPPED[app]')
    } finally {
      await rm(file, { force: true })
    }
    await expect.poll(() => text('swapped'), { timeout: 10_000 }).toContain('SWAPPED[layer]')
  })

  it.runIf(dev)(
    'follows a server util that overrides the one of the layer',
    { timeout: 60_000 },
    async () => {
      const file = `${rootDir}/server/utils/layer-greeting.ts`
      try {
        await writeFile(file, "export const getLayerGreeting = () => 'APP_GREETING'\n")
        await expect.poll(() => text('uses'), { timeout: 20_000 }).toContain('APP_GREETING')
      } finally {
        await rm(file, { force: true })
      }
      await expect.poll(() => text('uses'), { timeout: 20_000 }).toContain('LAYER_GREETING')
    },
  )

  it.runIf(dev && !isPackage)('follows the files of the layer', { timeout: 60_000 }, async () => {
    const util = `${layerDir}/server/utils/added.ts`
    const screen = `${layerDir}/screens/added.vue`
    try {
      await writeFile(screen, '<template><div>{{ getAdded() }}</div></template>\n')
      // compiled while the util does not exist yet
      await expect.poll(() => text('added'), { timeout: 20_000 }).toContain('getAdded')
      await writeFile(util, "export const getAdded = () => 'ADDED_UTIL'\n")
      await expect.poll(() => text('added'), { timeout: 20_000 }).toContain('ADDED_UTIL')
    } finally {
      await rm(util, { force: true })
    }
    try {
      await expect.poll(() => text('added'), { timeout: 20_000 }).toContain('getAdded is not')
    } finally {
      await rm(screen, { force: true })
    }
    await expect
      .poll(async () => (await fetch('/__trmnl__/added.html')).status, { timeout: 20_000 })
      .toBe(404)
    // the server is built again without the removed file
    expect(await text('uses')).toContain('LAYER_GREETING')
  })
})
