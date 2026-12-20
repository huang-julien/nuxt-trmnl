import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { setup, $fetch, fetch } from '@nuxt/test-utils/e2e'

describe('ssr', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('./fixtures/basic', import.meta.url)),
  })

  it('renders the index page', async () => {
    const html = await $fetch('/')
    expect(html).toContain('<div>basic</div>')
  })

  it('renders a screen to a 2-bit 800x480 PNG through renderTrmnlScreen', async () => {
    const response = await fetch('/screen')
    expect(response.headers.get('content-type')).toBe('image/png')
    const png = new DataView(await response.arrayBuffer())
    expect(png.getUint32(0)).toBe(0x89504E47) // PNG signature
    expect(png.getUint32(16)).toBe(800) // IHDR width
    expect(png.getUint32(20)).toBe(480) // IHDR height
    expect(png.getUint8(24)).toBe(2) // bit depth
    expect(png.getUint8(25)).toBe(0) // grayscale
  })

  it('does not expose screens as pages or preview routes in production', async () => {
    expect((await fetch('/hello')).status).toBe(404)
    expect((await fetch('/__trmnl__/hello.png')).status).toBe(404)
  })
})
