import { getRequestURL } from 'nuxt/server'
import { defineTrmnlDisplayHandler, nextTrmnlPlaylistScreen } from '#trmnl/server'

export default defineTrmnlDisplayHandler((event, device) => {
  if (device.model === 'x') return { screen: 'hello', refreshRate: 60 }
  if (device.model === 'refused') return false
  if (device.model === 'cloud')
    return { image: { url: 'https://example.com/cloud.png', filename: 'cloud' } }
  if (device.model === 'playlist')
    return nextTrmnlPlaylistScreen(device, [
      'hello',
      { screen: 'second', refreshRate: 30 },
      { cloud: true, baseUrl: `${getRequestURL(event).origin}/mock` },
    ])
})
