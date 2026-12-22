import { existsSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolveModulePath } from 'exsolve'
import type { Plugin } from 'vite'
import { addServerHandler, addServerImports, addServerTemplate, addVitePlugin, createResolver, defineNuxtModule, isNuxtMajorVersion } from '@nuxt/kit'
import { ENVIRONMENT, clientStylePlugin, screenEnvironmentPlugins } from './build'
import { createDevBridge } from './dev-bridge'

export interface ModuleOptions {
  /**
   * Directory scanned for screens, relative to the project root.
   * Screens are compiled in a Vite environment of their own.
   * @default 'screens'
   */
  dir: string
}

const SERVER_MODULES = ['nuxt/server', 'nitropack/runtime', 'nitro/runtime', 'h3']

const normalize = (path: string) => path.replace(/\\/g, '/')

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'nuxt-trmnl',
    configKey: 'trmnl',
  },
  defaults: {
    dir: 'screens',
  },
  async setup(options, nuxt) {
    if (isNuxtMajorVersion(4, nuxt) && !nuxt.options.experimental.viteEnvironmentApi) {
      throw new Error('[nuxt-trmnl] Screens are compiled in a dedicated Vite environment. Set `experimental.viteEnvironmentApi: true` in your Nuxt config.')
    }

    const resolver = createResolver(import.meta.url)
    const dir = normalize(resolver.resolve(nuxt.options.rootDir, options.dir))
    const outDir = normalize(resolver.resolve(nuxt.options.buildDir, 'dist/trmnl'))
    const entry = normalize(resolver.resolve('./runtime/screens/entry'))

    const cssRegistry = normalize(resolver.resolve('./runtime/shared/css'))

    const plugins = screenEnvironmentPlugins(nuxt, {
      dir,
      scan: () => existsSync(dir) ? readdirSync(dir).filter(file => file.endsWith('.vue')) : [],
      entry,
      cssRegistry,
      outDir,
    })

    addVitePlugin(clientStylePlugin({ dir, cssRegistry }), { server: false })

    nuxt.options.nitro.alias ||= {}
    if (nuxt.options.dev) {
      const bridge = await createDevBridge()
      plugins.push(bridge.plugin)
      nuxt.hook('close', bridge.close)
      addServerTemplate({
        filename: '#trmnl/dev-bridge',
        getContents: () => [
          `export const url = ${JSON.stringify(bridge.url)}`,
          `export const entry = ${JSON.stringify(entry)}`,
          'export const serverModules = {',
          ...SERVER_MODULES.flatMap((id) => {
            const file = resolveModulePath(id, { from: nuxt.options.modulesDir.map(dir => `${dir}/`), try: true })
            return file ? [`  ${JSON.stringify(pathToFileURL(file).href)}: () => import(${JSON.stringify(id)}),`] : []
          }),
          '}',
        ].join('\n'),
      })
      nuxt.options.nitro.alias['#trmnl/screens'] = resolver.resolve('./runtime/server/dev-screens')
    }
    else {
      nuxt.options.nitro.alias['#trmnl/screens'] = `${outDir}/screens.mjs`
    }

    ;((nuxt as unknown as { _appServerEnvironments?: Set<string> })._appServerEnvironments ??= new Set()).add(ENVIRONMENT)

    nuxt.hook('vite:extend', ({ config }) => {
      config.plugins ||= []
      config.plugins.push(...plugins)

      const ssr = config.environments?.ssr
      if (ssr) {
        config.environments![ENVIRONMENT] = {
          define: { ...ssr.define },
          resolve: { ...ssr.resolve, noExternal: config.ssr?.noExternal, external: config.ssr?.external },
          optimizeDeps: ssr.optimizeDeps,
          build: { rolldownOptions: { external: ssr.build?.rolldownOptions?.external } },
        }
      }

      // WORKAROUND  : `nuxt:ssr-styles` treats every non-client environment as the app's SSR build and shares state between them, which fails in a third environment.
      for (const plugin of (config.plugins as unknown[]).flat(Infinity as 1) as Array<Plugin | false | null | undefined>) {
        if (!plugin || plugin.name !== 'ssr-styles' || !plugin.applyToEnvironment) continue
        const original = plugin.applyToEnvironment
        plugin.applyToEnvironment = environment => environment.name === ENVIRONMENT ? false : original(environment)
      }
    })

    nuxt.hook('nitro:config', (nitro) => {
      nitro.externals ||= {}
      nitro.externals.external = [...(nitro.externals.external || []), /@takumi-rs\/core/]
    })

    nuxt.options.alias['#trmnl/server'] = resolver.resolve('./runtime/server/render')
    nuxt.options.alias['#trmnl/render'] = resolver.resolve('./runtime/shared/render')

    addServerImports([
      { name: 'renderTrmnlScreen', from: resolver.resolve('./runtime/server/render') },
    ])

    if (nuxt.options.dev) {
      addServerHandler({
        route: '/__trmnl__/:name',
        handler: resolver.resolve('./runtime/server/preview'),
      })
    }
  },
})
