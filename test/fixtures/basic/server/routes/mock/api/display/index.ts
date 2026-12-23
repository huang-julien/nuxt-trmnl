import { defineHandler, getRequestHeader } from 'nuxt/server'

// The call that moves the playlist of the TRMNL cloud: status 0, where `/api/display/current` answers 200.
export default defineHandler((event) =>
  getRequestHeader(event, 'access-token') === 'cloud-key'
    ? { status: 0, refresh_rate: 1800, image_url: 'https://example.com/next.png', filename: 'next' }
    : { status: 500, error: 'Device not found', reset_firmware: true },
)
