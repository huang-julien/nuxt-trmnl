import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { setup, $fetch, fetch } from '@nuxt/test-utils/e2e'
import { centrePixel, THROWING_SCREENS } from './utils'

const rootDir = fileURLToPath(new URL('./fixtures/basic', import.meta.url))
const ID = 'AA:BB:CC:DD:EE:FF'
const token = 'dashboard-secret'

const display = async (screen: string) => {
  const { api_key } = await $fetch<{ api_key: string }>('/api/setup', { headers: { ID } })
  return $fetch<{ status: number; image_url?: string; refresh_rate: number }>('/api/display', {
    headers: { ID, 'Access-Token': api_key, Model: screen },
  })
}

describe('error screen of the screens directory', async () => {
  await setup({ rootDir, nuxtConfig: { trmnl: { dir: 'screens-error' } } })

  it('replaces the module one, and is told the screen and its error', async () => {
    const shown = await display('throws')
    const url = new URL(shown.image_url!)
    expect(url.searchParams.get('s')).toBe('error')
    expect(JSON.parse(url.searchParams.get('p')!)).toEqual({
      screen: 'throws',
      error: { message: 'THROWS_MARKER', statusCode: 418 },
    })
    // black when the props are the ones expected
    expect(await centrePixel(await fetch(url.pathname + url.search))).toBe('black')
    expect(await centrePixel(await fetch(`/alias?token=${token}&screen=throws`))).toBe('black')
  })

  it('leaves the device as it is when the error screen throws too', async () => {
    expect(await display('throws-again')).toEqual({ status: 0, refresh_rate: 900 })
    const alias = await fetch(`/alias?token=${token}&screen=throws-again`)
    expect(alias.status).toBe(500)
    expect(await alias.text()).toContain('THROWS_AGAIN_MARKER')
  })
})

describe('without the error screen', async () => {
  await setup({ rootDir, nuxtConfig: { trmnl: { errorScreen: false } } })

  it.each(THROWING_SCREENS)(
    'leaves the device as it is when the screen throws %s',
    async (_where, screen) => {
      // no image: the firmware keeps what the panel shows, and asks again after the refresh rate
      expect(await display(screen)).toEqual({ status: 0, refresh_rate: 900 })
    },
  )

  it('answers 500 with the error on the dashboard routes', async () => {
    for (const route of ['alias', 'redirect']) {
      const response = await fetch(`/${route}?token=${token}&screen=throws-setup`)
      expect([route, response.status]).toEqual([route, 500])
      expect(await response.text()).toContain('THROWS_SETUP_MARKER')
    }
  })
})
