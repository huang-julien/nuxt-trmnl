import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { setup, fetch } from '@nuxt/test-utils/e2e'
import { centrePixel, CSS_SCREENS, IMAGE_SCREENS, THROWING_SCREENS } from './utils'

const rootDir = fileURLToPath(new URL('./fixtures/basic', import.meta.url))
const centre = async (screen: string) => centrePixel(await fetch(`/__trmnl__/${screen}.png`))

describe('dev', async () => {
  await setup({ rootDir, dev: true })

  it.each(CSS_SCREENS)('draws %s', async (_source, screen) => {
    expect(await centre(screen)).toBe('black')
  })

  it('does not give a screen the CSS of the others', async () => {
    for (const screen of ['css-imported', 'css-shared-a']) await centre(screen)
    expect(await centre('css-none')).toBe('white')
  })

  it.each(IMAGE_SCREENS)('draws %s', async (_source, screen) => {
    expect(await centre(screen)).toBe('black')
  })

  it('draws a screen without the picture that does not exist', async () => {
    expect(await centre('image-missing')).toBe('white')
  })

  it('sets `import.meta.trmnl` in a screen render only', async () => {
    const text = async (path: string) => (await fetch(path)).text()
    expect(await text('/__trmnl__/flag.html')).toContain('FLAG[IN_SCREEN_MARKER:true:true]')
    expect(await text('/flag')).toContain('FLAG[IN_APP_MARKER:false:false]')
    expect(JSON.parse(await text('/api/flag'))).toEqual({ trmnl: false })
    const plugin = await text('/_nuxt/plugins/flag.ts')
    expect(plugin).toContain('IN_APP_MARKER')
    expect(plugin).not.toContain('import.meta.trmnl')
  })

  it.each(THROWING_SCREENS)(
    'answers 500 with the error when a screen throws %s',
    async (_where, screen, message) => {
      for (const extension of ['png', 'html']) {
        const response = await fetch(`/__trmnl__/${screen}.${extension}`)
        expect([extension, response.status]).toEqual([extension, 500])
        expect(await response.text()).toContain(message)
      }
    },
  )

  it.each([
    ['an imported stylesheet', 'assets/edited.css', '#000', '#fff'],
    [
      'a style block',
      'screens/css-edited.vue',
      'display: flex;',
      'display: flex; background: #fff;',
    ],
  ])('draws %s again when it is edited', { timeout: 30_000 }, async (_source, path, from, to) => {
    const file = `${rootDir}/${path}`
    const source = await readFile(file, 'utf8')
    expect(await centre('css-edited')).toBe('black')
    try {
      await writeFile(file, source.replace(from, to))
      await expect.poll(() => centre('css-edited'), { timeout: 10_000 }).toBe('white')
    } finally {
      await writeFile(file, source)
    }
    await expect.poll(() => centre('css-edited'), { timeout: 10_000 }).toBe('black')
  })
})
