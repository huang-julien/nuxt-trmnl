import { useServerHooks } from 'nuxt/server'

export default () => {
  useServerHooks().hook('trmnl:display', (context) => {
    if (context.device.model === 'x') context.refreshRate = 60
    if (context.device.model === 'cloud') context.image = { url: 'https://example.com/cloud.png', filename: 'cloud' }
  })
}
