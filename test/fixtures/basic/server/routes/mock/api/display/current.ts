import { defineHandler, getRequestHeader } from 'nuxt/server'

// Stands in for the TRMNL cloud, with the response its docs give.
export default defineHandler((event) =>
  getRequestHeader(event, 'access-token') === 'cloud-key'
    ? {
        status: 200,
        refresh_rate: 1800,
        image_url: 'https://example.com/cloud.png',
        filename: 'cloud',
      }
    : { status: 500, error: 'Device not found', reset_firmware: true },
)
