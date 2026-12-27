import { getRequestURL } from 'nuxt/server'
import { defineTrmnlDisplayHandler, nextTrmnlPlaylistScreen } from '#trmnl/server'

const positions = new Map<string, number>()
const storage = {
  getItem: (key: string) => positions.get(key),
  setItem: (key: string, value: number) => positions.set(key, value),
}

export default defineTrmnlDisplayHandler((event, device) => {
  if (device.model === 'x') return { screen: 'hello', refreshRate: 60 }
  if (device.model === 'refused') return false
  if (device.model?.startsWith('throws')) return device.model
  if (device.model === 'cloud')
    return { image: { url: 'https://example.com/cloud.png', filename: 'cloud' } }
  if (device.model === 'playlist' || device.model === 'clock')
    return nextTrmnlPlaylistScreen(
      device,
      [
        'hello',
        { screen: 'second', refreshRate: 30 },
        { cloud: true, baseUrl: `${getRequestURL(event).origin}/mock` },
      ],
      device.model === 'playlist' ? { storage } : undefined,
    )
})
