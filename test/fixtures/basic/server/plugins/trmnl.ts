import { getRequestURL, useServerHooks } from 'nuxt/server'

export default () => {
  useServerHooks().hook('trmnl:playlist', (context, event) => {
    context.playlist =
      context.device.model === 'playlist'
        ? context.playlist.map((item) =>
            typeof item === 'object' && 'cloud' in item
              ? { ...item, baseUrl: `${getRequestURL(event).origin}/mock` }
              : item,
          )
        : []
  })
  useServerHooks().hook('trmnl:display', (context) => {
    if (context.device.model === 'x') context.refreshRate = 60
    if (context.device.model === 'cloud')
      context.image = { url: 'https://example.com/cloud.png', filename: 'cloud' }
  })
}
