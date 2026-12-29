import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { setup, $fetch, fetch, url, useTestContext } from '@nuxt/test-utils/e2e'
import { centrePixel, CSS_SCREENS, hasInk, IMAGE_SCREENS, THROWING_SCREENS } from './utils'

const clientFiles = async () => {
  const dir = `${useTestContext().nuxt!.options.nitro.output!.dir}/public/_nuxt`
  const files = (await readdir(dir)).filter((file) => /\.(?:js|css)$/.test(file))
  return Promise.all(files.map((file) => readFile(`${dir}/${file}`, 'utf8')))
}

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
    expect(png.getUint32(0)).toBe(0x89504e47) // PNG signature
    expect(png.getUint32(16)).toBe(800) // IHDR width
    expect(png.getUint32(20)).toBe(480) // IHDR height
    expect(png.getUint8(24)).toBe(2) // bit depth
    expect(png.getUint8(25)).toBe(0) // grayscale
  })

  it('refuses to render a size that is not whole pixels from 1 to 2048', async () => {
    for (const width of ['30000', '2049', '0.5', '-5']) {
      const response = await fetch(`/screen?width=${width}`)
      expect([width, response.status, response.statusText]).toEqual([width, 400, 'RangeError'])
    }
    expect((await fetch('/screen?width=2048')).status).toBe(200)
  })

  it('draws every image when many are asked for at once', async () => {
    const responses = await Promise.all(Array.from({ length: 8 }, () => fetch('/screen')))
    expect(responses.map((response) => response.status)).toEqual(
      Array.from({ length: 8 }, () => 200),
    )
    // a refused size does not keep a place
    await Promise.all(Array.from({ length: 4 }, () => fetch('/screen?width=0.5')))
    expect((await fetch('/screen')).status).toBe(200)
  })

  it('does not make other images wait for a slow download', { timeout: 20_000 }, async () => {
    const hang = encodeURIComponent(new URL('/hang', url('/')).href)
    // more of them than there are turns to draw
    const slow = Array.from({ length: 3 }, (_, index) => fetch(`/screen?src=${hang}?${index}`))
    await new Promise((resolve) => setTimeout(resolve, 500))

    const start = Date.now()
    expect((await fetch('/screen')).status).toBe(200)
    expect(Date.now() - start).toBeLessThan(2000)

    // the slow ones are drawn too, without the image that did not come
    const responses = await Promise.all(slow)
    expect(responses.map((response) => response.status)).toEqual([200, 200, 200])
    expect(Date.now() - start).toBeLessThan(8000)
  })

  it('gives screens the server auto-imports, after the app ones', async () => {
    // `getGreeting` from `server/utils`, `useStorage` from Nitro, `useRuntimeConfig` from the app
    expect(await $fetch('/auto')).toContain('AUTO_IMPORT_MARKER 41 0 true /')
  })

  it('does not expose screens as pages or preview routes in production', async () => {
    expect((await fetch('/hello')).status).toBe(404)
    expect((await fetch('/__trmnl__/hello.png')).status).toBe(404)
  })

  describe('css of a screen', () => {
    const centre = async (screen: string) => centrePixel(await fetch(`/png?screen=${screen}`))

    it.each(CSS_SCREENS)('draws %s', async (_source, screen) => {
      expect(await centre(screen)).toBe('black')
    })

    it('does not give a screen the CSS of the others', async () => {
      // the others are loaded: their CSS is registered
      for (const screen of ['css-imported', 'css-shared-a']) await centre(screen)
      expect(await centre('css-none')).toBe('white')

      const colors = []
      for (const color of ['black', 'white', 'black'])
        colors.push(await centre(`css-same-${color}`))
      expect(colors).toEqual(['black', 'white', 'black'])
    })
  })

  describe('pictures of a screen', () => {
    const centre = async (screen: string) => centrePixel(await fetch(`/png?screen=${screen}`))

    it.each(IMAGE_SCREENS)('draws %s', async (_source, screen) => {
      expect(await centre(screen)).toBe('black')
    })

    it('draws a screen without the picture that does not exist', async () => {
      expect(await centre('image-missing')).toBe('white')
    })
  })

  describe('a screen that throws', () => {
    it.each(THROWING_SCREENS)(
      'draws no image when it throws %s',
      async (_where, screen, message) => {
        const response = await fetch(`/png?screen=${screen}`)
        expect(response.status).toBe(500)
        expect(response.headers.get('content-type')).not.toBe('image/png')
        const body = await response.text()
        expect(body).toContain(screen)
        expect(body).toContain(message)
      },
    )

    it('still draws the other screens', async () => {
      await fetch('/png?screen=throws-setup')
      expect((await fetch('/png?screen=hello')).status).toBe(200)
    })
  })

  it('sends nothing of the screens to the browser', async () => {
    const client = await clientFiles()
    // the app's own CSS is there
    expect(client.join()).toContain('.trmnl-global-fill')
    expect(client.join()).not.toMatch(/HELLO_SCREEN_MARKER|\.imported-fill|\._fill_/)
  })

  describe('import.meta.trmnl', () => {
    it('is true in a screen render', async () => {
      expect(await $fetch('/mashup?screen=flag')).toContain('FLAG[IN_SCREEN_MARKER:true:true]')
    })

    it('is false in a page render and in server code', async () => {
      expect(await $fetch('/flag')).toContain('FLAG[IN_APP_MARKER:false:false]')
      expect(await $fetch('/api/flag')).toEqual({ trmnl: false })
    })

    it('is replaced in the client build', async () => {
      const client = (await clientFiles()).join()
      expect(client).toContain('IN_APP_MARKER')
      expect(client).not.toMatch(/IN_SCREEN_MARKER|import\.meta\.trmnl/)
    })
  })

  describe('screens inside a screen', () => {
    it('tells a screen on its own that it fills the display', async () => {
      // rendered at a pixel ratio of 2: 800x480 device pixels are 400x240 CSS pixels
      expect(await $fetch('/mashup?screen=view')).toContain('VIEW[:full:400x240]')
    })

    it('renders screens in a screen with <TrmnlScreen> and tells each its size', async () => {
      const html = await $fetch<string>('/mashup')
      expect(html).toContain('HELLO_SCREEN_MARKER')
      expect(html).toContain('VIEW[a:half-vertical:200x240]')
      expect(html).toContain('VIEW[b:quadrant:200x120]')
      expect(html).toContain('VIEW[c:quadrant:150x100]')
      expect(html).toMatch(/style="[^"]*width:200px;height:120px/)
      expect(html).toMatch(/style="[^"]*width:150px;height:100px/)
      // an unknown screen leaves its box empty
      expect(html).toMatch(/width:200px;height:240px;?"[^>]*><\/div>/)
    })
  })

  describe('device api', () => {
    const ID = 'AA:BB:CC:DD:EE:FF'
    const setup = () =>
      $fetch<{ status: number; api_key: string; friendly_id: string }>('/api/setup', {
        headers: { ID },
      })

    it('registers a device and gives it a stable key', async () => {
      const first = await setup()
      expect(first.status).toBe(200)
      expect(first.api_key).toMatch(/^[0-9a-f]{32}$/)
      expect(first.friendly_id).toMatch(/^[0-9A-F]{6}$/)
      expect(await setup()).toEqual(first)
      expect((await $fetch<{ status: number }>('/api/setup')).status).toBe(404)
      expect(
        (await $fetch<{ status: number }>('/api/setup', { headers: { ID: '00:00:00:00:00:00' } }))
          .status,
      ).toBe(404)
    })

    it('gives no key to an id that is not a MAC address', async () => {
      for (const id of [
        `${ID}?x`,
        `${ID}/a`,
        'AA:BB:CC:DD:EE',
        'AABBCCDDEEFF',
        'GG:BB:CC:DD:EE:FF',
        'x',
      ]) {
        const answer = await $fetch<{ status: number; api_key?: string }>('/api/setup', {
          headers: { ID: id },
        })
        expect([id, answer.status, answer.api_key]).toEqual([id, 404, undefined])
      }
      // the firmware's own spelling is not the only one
      expect(
        (await $fetch<{ api_key: string }>('/api/setup', { headers: { ID: ID.toLowerCase() } }))
          .api_key,
      ).toBe((await setup()).api_key)
    })

    it('refuses a device unless the setup callback accepts it', async () => {
      const answer = (query: string) =>
        $fetch<{ status: number; api_key?: string; message: string }>(`/setup-closed${query}`, {
          headers: { ID },
        })
      for (const query of [
        '',
        '?answer=number',
        '?answer=empty',
        '?answer=no-key',
        '?answer=empty-key',
        '?answer=number-key',
      ]) {
        const closed = await answer(query)
        expect([query, closed.status, closed.api_key]).toEqual([query, 404, undefined])
      }
      expect(await answer('?answer=text')).toMatchObject({ status: 200, message: 'Welcome' })
      expect(await answer('?answer=key')).toMatchObject({
        status: 200,
        api_key: 'custom',
        message: 'Welcome',
      })
    })

    it('does not let a setup answer be cached', async () => {
      for (const [path, id, status] of [
        ['/api/setup', ID, 200],
        ['/api/setup', '00:00:00:00:00:00', 404],
        ['/api/setup', 'x', 404],
        ['/setup-closed?answer=key', ID, 200],
        ['/setup-closed?answer=empty-key', ID, 404],
      ] as const) {
        const response = await fetch(path, { headers: { ID: id } })
        const answer = (await response.json()) as { status: number }
        expect([path, id, answer.status, response.headers.get('cache-control')]).toEqual([
          path,
          id,
          status,
          'no-store',
        ])
      }
    })

    it('renders 800x480 when the device sends a size it cannot have', async () => {
      const { api_key } = await setup()
      for (const [Width, Height] of [
        ['30000', '30000'],
        ['-5', '480'],
        ['800.5', '0'],
        ['1e9', 'tall'],
      ]) {
        const { image_url } = await $fetch<{ image_url: string }>('/api/display', {
          headers: { ID, 'Access-Token': api_key, Width: Width!, Height: Height!, Model: 'x' },
        })
        const query = new URL(image_url).searchParams
        expect([query.get('w'), query.get('h')]).toEqual(['800', '480'])
      }
    })

    it('answers 202 on /api/display without the device key', async () => {
      expect(await $fetch('/api/display', { headers: { ID } })).toEqual({ status: 202 })
      expect(await $fetch('/api/display', { headers: { ID: ID, 'Access-Token': 'nope' } })).toEqual(
        { status: 202 },
      )
      const { api_key } = await setup()
      expect(
        await $fetch('/api/display', {
          headers: { ID: ID, 'Access-Token': api_key, Model: 'refused' },
        }),
      ).toEqual({ status: 202 })
    })

    it('leaves the device as it is when the handler picks no screen', async () => {
      const { api_key } = await setup()
      expect(
        await $fetch('/api/display', { headers: { ID: ID, 'Access-Token': api_key } }),
      ).toEqual({ status: 0, refresh_rate: 900 })
    })

    describe('error screen', () => {
      const display = async (screen: string) => {
        const { api_key } = await setup()
        const answer = await $fetch<{
          status: number
          image_url: string
          filename: string
          refresh_rate: number
        }>('/api/display', { headers: { ID: ID, 'Access-Token': api_key, Model: screen } })
        const url = new URL(answer.image_url)
        return { ...answer, url, path: url.pathname + url.search }
      }

      it.each(THROWING_SCREENS)(
        'shows the error screen when the screen throws %s',
        async (_where, screen, message) => {
          const shown = await display(screen)
          expect(shown).toMatchObject({ status: 0, refresh_rate: 900 })
          // the URL is the error screen's own: it draws the same image again
          expect(shown.url.searchParams.get('s')).toBe('error')
          const props = JSON.parse(shown.url.searchParams.get('p')!)
          expect(props.screen).toBe(screen)
          expect(props.error.message).toContain(message)

          const image = await fetch(shown.path)
          expect(image.headers.get('content-type')).toBe('image/png')
          expect(await hasInk(image)).toBe(true)
          // the same name on the next call: the device does not draw the error again
          expect((await display(screen)).filename).toBe(shown.filename)
        },
      )

      it('shows the screen again when it stops throwing', async () => {
        await $fetch('/throws-toggle')
        const fine = await display('throws-toggle')
        expect(fine.url.searchParams.get('s')).toBe('throws-toggle')

        await $fetch('/throws-toggle?on=1')
        const failed = await display('throws-toggle')
        expect(failed.url.searchParams.get('s')).toBe('error')
        expect(failed.filename).not.toBe(fine.filename)

        await $fetch('/throws-toggle')
        expect((await display('throws-toggle')).filename).toBe(fine.filename)
      })

      it('serves the error screen when an image is drawn again and its screen throws', async () => {
        await $fetch('/throws-toggle')
        const fine = await display('throws-toggle')
        const before = new Uint8Array(await (await fetch(fine.path)).arrayBuffer())
        // more images than the server keeps: this one is drawn again from its URL
        const { api_key } = await setup()
        for (let index = 0; index < 70; index++)
          await $fetch('/api/display', {
            headers: { ID: ID, 'Access-Token': api_key, Model: 'x', Width: String(200 + index) },
          })

        await $fetch('/throws-toggle?on=1')
        try {
          const image = await fetch(fine.path)
          expect(image.status).toBe(200)
          const after = new Uint8Array(await image.clone().arrayBuffer())
          expect(await hasInk(image)).toBe(true)
          expect(Buffer.from(after).equals(Buffer.from(before))).toBe(false)
        } finally {
          await $fetch('/throws-toggle')
        }
      })
    })

    it('renders the screen at the device size behind a signed url', async () => {
      const { api_key } = await setup()
      const headers = { ID: ID, 'Access-Token': api_key, Width: '400', Height: '300', Model: 'x' }
      const display = await $fetch<{
        status: number
        image_url: string
        filename: string
        refresh_rate: number
      }>('/api/display', { headers })
      expect(display.status).toBe(0)
      expect(display.refresh_rate).toBe(60)
      expect(display.filename).toMatch(/^[0-9a-f]{24}$/)
      expect((await $fetch<{ filename: string }>('/api/display', { headers })).filename).toBe(
        display.filename,
      )

      const url = new URL(display.image_url)
      expect(url.pathname).toBe(`/trmnl-images/${display.filename}.png`)
      const image = await fetch(url.pathname + url.search)
      expect(image.headers.get('content-type')).toBe('image/png')
      const png = new DataView(await image.arrayBuffer())
      expect(png.getUint32(16)).toBe(400)
      expect(png.getUint32(20)).toBe(300)

      // the signature is for this image: it does not open another name
      expect((await fetch(`/trmnl-images/${'0'.repeat(24)}.png${url.search}`)).status).toBe(404)
      url.searchParams.set('w', '800')
      expect((await fetch(url.pathname + url.search)).status).toBe(404)
      expect((await fetch(url.pathname)).status).toBe(404)
      // refused by the schema, before any signature is computed
      url.searchParams.set('w', 'wide')
      expect((await fetch(url.pathname + url.search)).status).toBe(404)
      url.searchParams.delete('w')
      expect((await fetch(url.pathname + url.search)).status).toBe(404)
    })

    it('shows an image served elsewhere when the handler gives one', async () => {
      const { api_key } = await setup()
      const display = await $fetch<{ image_url: string; filename: string }>('/api/display', {
        headers: { ID: ID, 'Access-Token': api_key, Model: 'cloud' },
      })
      expect(display).toMatchObject({
        status: 0,
        image_url: 'https://example.com/cloud.png',
        filename: 'cloud',
      })
    })

    it('picks the playlist item from the clock without a storage', async () => {
      const { api_key } = await setup()
      const display = () =>
        $fetch<{ image_url: string; filename: string; refresh_rate: number }>('/api/display', {
          headers: { ID: ID, 'Access-Token': api_key, Model: 'clock' },
        })
      const shown = [await display(), await display()]
      expect(shown[0]!.image_url).toBeTruthy()
      // the same item both times: each of the three has a refresh rate of its own
      expect(shown[1]!.refresh_rate).toBe(shown[0]!.refresh_rate)
    })

    it('goes through the playlist with a storage, one item per call and per device', async () => {
      const { api_key } = await setup()
      const headers = { ID: ID, 'Access-Token': api_key, Model: 'playlist' }
      const display = () =>
        $fetch<{ image_url: string; filename: string; refresh_rate: number }>('/api/display', {
          headers,
        })
      const shown = [await display(), await display(), await display()]

      // The first item depends on the clock, the order does not.
      const cloud = shown.findIndex((item) => item.filename === 'next')
      const [hello, second] = [shown[(cloud + 1) % 3]!, shown[(cloud + 2) % 3]!]
      expect(shown[cloud]).toMatchObject({
        image_url: 'https://example.com/next.png',
        refresh_rate: 1800,
      })
      expect(hello.refresh_rate).toBe(900)
      expect(second.refresh_rate).toBe(30)
      expect(second.filename).not.toBe(hello.filename)
      expect((await display()).filename).toBe(shown[0]!.filename)

      // Fetching the image does not move the playlist.
      const next = [await display(), await display()].find((item) => item.filename !== 'next')!
      const url = new URL(next.image_url)
      expect((await fetch(url.pathname + url.search)).status).toBe(200)
      expect((await fetch(url.pathname + url.search)).status).toBe(200)
    })

    it('reads a screen from a TRMNL display api', async () => {
      const cloud = (key: string) => $fetch<{ screen: unknown }>('/cloud', { query: { key } })
      expect((await cloud('cloud-key')).screen).toEqual({
        url: 'https://example.com/cloud.png',
        filename: 'cloud',
        refreshRate: 1800,
      })
      expect((await cloud('nope')).screen).toBeNull()
    })

    it('accepts device logs', async () => {
      const { api_key } = await setup()
      const response = await fetch('/api/log', {
        method: 'POST',
        headers: { ID: ID, 'Access-Token': api_key, 'content-type': 'application/json' },
        body: JSON.stringify({ logs: [{ message: 'hi' }] }),
      })
      expect(response.status).toBe(204)
      expect(await $fetch('/logs')).toEqual([`${ID} 1`])
    })

    describe('custom device keys', () => {
      const pair = async () => {
        const answer = await $fetch<{ status: number; api_key: string }>('/custom/setup', {
          headers: { ID },
        })
        expect(answer.status).toBe(200)
        return answer.api_key
      }
      const display = (key?: string, id = ID) =>
        $fetch<{ status: number; image_url?: string }>('/custom/display', {
          headers: { ID: id, ...(key !== undefined && { 'Access-Token': key }) },
        })
      const log = (message: string, key?: string) =>
        fetch('/custom/log', {
          method: 'POST',
          headers: {
            ID,
            ...(key && { 'Access-Token': key }),
            'content-type': 'application/json',
          },
          body: JSON.stringify({ logs: [{ message }] }),
        })

      it('gives the device the key of the setup callback', async () => {
        const key = await pair()
        expect(key).toMatch(/^[0-9a-f]{32}$/)
        expect(key).not.toBe((await setup()).api_key)
      })

      it('answers the default message when the setup callback gives a key only', async () => {
        const answer = await $fetch<{ message: string }>('/custom/setup', { headers: { ID } })
        expect(answer.message).toBe('Device registered')
      })

      it('derives the key the default setup gives', async () => {
        const { key } = await $fetch<{ key: string }>('/custom/derived', { headers: { ID } })
        expect(key).toBe((await setup()).api_key)
      })

      it('answers /display to the custom key only', async () => {
        const key = await pair()
        const shown = await display(key)
        expect(shown.status).toBe(0)
        expect(shown.image_url).toBeTruthy()

        const derived = (await setup()).api_key
        for (const refused of [derived, 'nope', '', undefined])
          expect([refused, await display(refused)]).toEqual([refused, { status: 202 }])
      })

      it('refuses the old key once the device has a new one', async () => {
        const old = await pair()
        expect((await display(old)).status).toBe(0)
        const key = await pair()
        expect(key).not.toBe(old)
        expect(await display(old)).toEqual({ status: 202 })
        expect((await display(key)).status).toBe(0)
      })

      it('refuses the device when `verifyKey` throws, rejects or does not return `true`', async () => {
        await pair()
        for (const key of ['throws', 'rejects', 'truthy'])
          expect([key, await display(key)]).toEqual([key, { status: 202 }])
      })

      it('refuses a device that was never paired', async () => {
        const key = await pair()
        expect(await display(key, '11:22:33:44:55:66')).toEqual({ status: 202 })
      })

      it('refuses a device once its key is revoked', async () => {
        const key = await pair()
        expect((await display(key)).status).toBe(0)
        expect(await $fetch('/custom/revoke', { headers: { ID } })).toEqual({ revoked: true })
        expect(await display(key)).toEqual({ status: 202 })
        expect((await log('revoked', key)).status).toBe(204)
        expect(await $fetch('/custom/logs')).not.toContain('revoked')
      })

      it('gives the logs of the custom key only to the callback', async () => {
        const key = await pair()
        const derived = (await setup()).api_key
        for (const sent of [derived, 'nope', 'throws', 'rejects', undefined, key]) {
          const response = await log(sent ?? 'missing', sent)
          expect([sent, response.status]).toEqual([sent, 204])
        }
        expect(await $fetch('/custom/logs')).toEqual([key])
      })
    })
  })

  describe('dashboard handlers', () => {
    const token = 'dashboard-secret'

    it('refuses requests without the token', async () => {
      expect((await fetch('/alias')).status).toBe(404)
      expect((await fetch('/alias?token=nope')).status).toBe(404)
      expect((await fetch(`/alias?token=${token}&token=${token}`)).status).toBe(404)
      expect((await fetch('/redirect')).status).toBe(404)
      expect((await fetch(`/redirect?token=${token}&refuse=1`)).status).toBe(404)
    })

    it('serves an image with a content-length for the Alias plugin', async () => {
      const image = await fetch(`/alias?token=${token}`)
      expect(image.headers.get('content-type')).toBe('image/png')
      const data = await image.arrayBuffer()
      expect(image.headers.get('content-length')).toBe(String(data.byteLength))
      expect(new DataView(data).getUint8(24)).toBe(1) // bit depth
    })

    it('answers the Redirect plugin with a signed image url', async () => {
      const redirect = await $fetch<{ filename: string; url: string; refresh_rate: number }>(
        '/redirect',
        { query: { token } },
      )
      expect(redirect.refresh_rate).toBe(120)
      const url = new URL(redirect.url)
      expect(url.pathname).toBe(`/trmnl-images/${redirect.filename}.png`)

      const image = await fetch(url.pathname + url.search)
      expect(image.headers.get('content-length')).toBeTruthy()
      expect(new DataView(await image.arrayBuffer()).getUint32(16)).toBe(400)

      url.searchParams.set('s', 'other')
      expect((await fetch(url.pathname + url.search)).status).toBe(404)
      // refused by the schema, before any signature is computed
      for (const [name, value] of [
        ['d', '3'],
        ['w', '4e2'],
        ['p', '[1]'],
        ['extra', '1'],
      ] as const) {
        const invalid = new URL(redirect.url)
        invalid.searchParams.set(name, value)
        expect((await fetch(invalid.pathname + invalid.search)).status).toBe(404)
      }
    })

    it('serves the error screen when the screen throws', async () => {
      const alias = await fetch(`/alias?token=${token}&screen=throws-setup`)
      expect(alias.status).toBe(200)
      expect(alias.headers.get('content-length')).toBeTruthy()
      expect(await hasInk(alias)).toBe(true)

      const redirect = await $fetch<{ url: string }>('/redirect', {
        query: { token, screen: 'throws-setup' },
      })
      const url = new URL(redirect.url)
      expect(url.searchParams.get('s')).toBe('error')
      expect(await hasInk(await fetch(url.pathname + url.search))).toBe(true)
    })
  })
})
