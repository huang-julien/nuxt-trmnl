import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { randomBytes } from 'node:crypto'
import type { Plugin, ViteDevServer } from 'vite'
import { ENVIRONMENT } from './build'

/**
 * Serves the `trmnl` environment's modules to the module runner in the Nitro dev worker.
 * Bound to the loopback interface, behind a random path.
 */
export async function createDevBridge() {
  const token = randomBytes(16).toString('hex')
  let resolveServer!: (server: ViteDevServer) => void
  const vite = new Promise<ViteDevServer>((resolve) => {
    resolveServer = resolve
  })
  let version = 0

  const http = createServer(async (req, res) => {
    try {
      if (req.url === `/${token}/version`) return res.end(String(version))
      if (req.url !== `/${token}/invoke` || req.method !== 'POST') return res.writeHead(404).end()

      let body = ''
      for await (const chunk of req) body += chunk
      const result = await (
        await vite
      ).environments[ENVIRONMENT]!.hot.handleInvoke(JSON.parse(body))
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(result))
    } catch (error) {
      res.writeHead(500).end(String(error))
    }
  })
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))

  const plugin: Plugin = {
    name: 'nuxt-trmnl:dev-bridge',
    configureServer(server) {
      resolveServer(server)
      // a file was added or removed: `hotUpdate` only covers modules already in the graph
      server.watcher.on('add', () => version++).on('unlink', () => version++)
    },
    hotUpdate() {
      if (this.environment.name === ENVIRONMENT) version++
    },
  }

  return {
    url: `http://127.0.0.1:${(http.address() as AddressInfo).port}/${token}`,
    plugin,
    close: () => new Promise<void>((resolve) => http.close(() => resolve())),
  }
}
