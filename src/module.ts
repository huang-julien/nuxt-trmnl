import { existsSync, readdirSync } from 'node:fs'
import { isAbsolute, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveModulePath } from 'exsolve'
import type { Plugin } from 'vite'
import {
  addComponent,
  addImports,
  addServerHandler,
  addServerImports,
  addServerTemplate,
  addTemplate,
  addVitePlugin,
  createResolver,
  defineNuxtModule,
  isNuxtMajorVersion,
  updateTemplates,
  useLogger,
} from '@nuxt/kit'
import { ENVIRONMENT, clientStylePlugin, screenEnvironmentPlugins } from './build'
import { createDevBridge } from './dev-bridge'
import { DEV_SERVER_IMPORTS_URL, SERVER_IMPORTS_ID, createServerImports } from './server-imports'
import type { TrmnlServerHooks } from './runtime/server/device'
import type { TrmnlPlaylistItem } from './runtime/server/playlist'

export type {
  TrmnlDevice,
  TrmnlDisplayContext,
  TrmnlLogContext,
  TrmnlServerHooks,
} from './runtime/server/device'
export type {
  TrmnlPlaylistCloud,
  TrmnlPlaylistContext,
  TrmnlPlaylistItem,
  TrmnlPlaylistScreen,
} from './runtime/server/playlist'
export type { TrmnlScreenView, TrmnlView } from './runtime/shared/view'

declare module 'nuxt/schema' {
  interface NuxtServerHooks extends TrmnlServerHooks {}
}

export interface ModuleOptions {
  /**
   * Directory scanned for screens, relative to the project root.
   * Screens are compiled in a Vite environment of their own.
   * @default 'screens'
   */
  dir: string
  /**
   * Register `/api/display` and `/api/log`, the endpoints the TRMNL firmware calls once registered.
   * `/api/setup` is yours: export `defineTrmnlSetupHandler()` from `server/api/setup.get.ts`, or turn `setup` on.
   * @default true
   */
  api: boolean
  /**
   * Register `/api/setup` as well, accepting every device that asks.
   * Leave it off to decide which devices register, in a `server/api/setup.get.ts` of your own.
   * @default false
   */
  setup: boolean
  /**
   * Screen `/api/display` shows unless a `trmnl:display` hook picks another.
   * @default the first screen of `dir`
   */
  screen?: string
  /**
   * Screens `/api/display` goes through, one per call and per device, in place of `screen`:
   * a screen name, `{ screen, props, refreshRate }`, or `{ cloud: true }` for the next screen of a TRMNL dashboard.
   * `{ cloud: true }` reads the dashboard with the `cloudApiKey` option.
   * A `trmnl:playlist` hook can give a device a list of its own.
   * @example ['weather', { screen: 'agenda', refreshRate: 300 }, { cloud: true }]
   */
  playlist?: TrmnlPlaylistItem[]
  /**
   * API key of the device on trmnl.com whose dashboard `{ cloud: true }` playlist items show.
   * A shortcut for `runtimeConfig.trmnl.cloudApiKey`: set either, or `NUXT_TRMNL_CLOUD_API_KEY`.
   */
  cloudApiKey?: string
  /**
   * Seconds a device sleeps between two `/api/display` calls.
   * @default 900
   */
  refreshRate: number
  /**
   * Secret the TRMNL dashboard sends as `?token=` to `defineTrmnlAliasHandler()` and
   * `defineTrmnlRedirectHandler()` routes. They refuse every request while it is empty.
   * Set it with `NUXT_TRMNL_DASHBOARD_TOKEN`.
   */
  dashboardToken?: string
  /**
   * Path of the route that serves the images `/api/display` and `defineTrmnlRedirectHandler()` link to.
   * It answers only to the signed URLs they give out. `false` skips the route; `api` must be off then.
   * @default '/api/trmnl/image'
   */
  imagePath: string | false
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
    api: true,
    setup: false,
    imagePath: '/api/trmnl/image',
    refreshRate: 900,
  },
  async setup(options, nuxt) {
    if (isNuxtMajorVersion(4, nuxt) && !nuxt.options.experimental.viteEnvironmentApi) {
      throw new Error(
        '[nuxt-trmnl] Screens are compiled in a dedicated Vite environment. Set `experimental.viteEnvironmentApi: true` in your Nuxt config.',
      )
    }

    const resolver = createResolver(import.meta.url)
    const dir = normalize(resolver.resolve(nuxt.options.rootDir, options.dir))
    const outDir = normalize(resolver.resolve(nuxt.options.buildDir, 'dist/trmnl'))
    const entry = normalize(resolver.resolve('./runtime/screens/entry'))

    const cssRegistry = normalize(resolver.resolve('./runtime/shared/css'))

    const scan = () =>
      existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith('.vue')) : []

    const plugins = screenEnvironmentPlugins(nuxt, {
      dir,
      scan,
      entry,
      cssRegistry,
      outDir,
    })

    const serverImports = createServerImports({ dir, dev: nuxt.options.dev })
    plugins.push(...serverImports.plugins)
    let reloadServer = async () => {}
    nuxt.hook('nitro:init', (nitro) => {
      reloadServer = () =>
        (nitro.hooks.callHook as (name: string) => Promise<void>)(
          nuxt.options._nitroMajor === 3 ? 'build:reload' : 'rollup:reload',
        )
      return serverImports.use(nitro.options.imports, nitro.options.scanDirs)
    })
    nuxt.hook('imports:context', (context) => serverImports.useAppImports(context.getImports))

    addServerTemplate({
      filename: SERVER_IMPORTS_ID,
      getContents: () =>
        `export * from '${nuxt.options._nitroMajor === 3 ? '#imports/server' : '#imports'}'`,
    })

    const types = addTemplate({
      filename: 'types/trmnl-server-imports.d.ts',
      write: true,
      getContents: () =>
        serverImports.declarations((i) => {
          const from = i.typeFrom || i.from
          if (!isAbsolute(from)) return from
          const path = normalize(relative(`${nuxt.options.buildDir}/types`, from))
          return (path.startsWith('.') ? path : `./${path}`).replace(/\.[cm]?[jt]sx?$/, '')
        }),
    })
    nuxt.hook('builder:watch', async (_event, path) => {
      if (!(await serverImports.refresh(resolver.resolve(nuxt.options.srcDir, path)))) return
      await updateTemplates({ filter: (template) => template.filename === types.filename })
      await reloadServer()
    })
    nuxt.hook('prepare:types', ({ tsConfig }) => {
      const buildDir = nuxt.options.buildDir
      tsConfig.include ||= []
      tsConfig.include.push(
        normalize(relative(buildDir, `${dir}/**/*`)),
        normalize(relative(buildDir, types.dst)),
      )
    })

    addVitePlugin(clientStylePlugin({ dir, cssRegistry }), { server: false })

    nuxt.options.nitro.alias ||= {}
    if (nuxt.options.dev) {
      const bridge = await createDevBridge()
      plugins.push(bridge.plugin)
      nuxt.hook('close', bridge.close)
      addServerTemplate({
        filename: '#trmnl/dev-bridge',
        getContents: () =>
          [
            `export const url = ${JSON.stringify(bridge.url)}`,
            `export const entry = ${JSON.stringify(entry)}`,
            'export const serverModules = {',
            `  ${JSON.stringify(DEV_SERVER_IMPORTS_URL)}: () => import(${JSON.stringify(SERVER_IMPORTS_ID)}),`,
            ...SERVER_MODULES.flatMap((id) => {
              const file = resolveModulePath(id, {
                from: nuxt.options.modulesDir.map((dir) => `${dir}/`),
                try: true,
              })
              return file
                ? [
                    `  ${JSON.stringify(pathToFileURL(file).href)}: () => import(${JSON.stringify(id)}),`,
                  ]
                : []
            }),
            '}',
          ].join('\n'),
      })
      nuxt.options.nitro.alias['#trmnl/screens'] = resolver.resolve('./runtime/server/dev-screens')
    } else {
      nuxt.options.nitro.alias['#trmnl/screens'] = `${outDir}/screens.mjs`
    }

    ;((nuxt as unknown as { _appServerEnvironments?: Set<string> })._appServerEnvironments ??=
      new Set()).add(ENVIRONMENT)

    nuxt.hook('vite:extend', ({ config }) => {
      config.plugins ||= []
      config.plugins.push(...plugins)

      const ssr = config.environments?.ssr
      if (ssr) {
        config.environments![ENVIRONMENT] = {
          define: { ...ssr.define },
          resolve: {
            ...ssr.resolve,
            noExternal: config.ssr?.noExternal,
            external: config.ssr?.external,
          },
          optimizeDeps: ssr.optimizeDeps,
          build: { rolldownOptions: { external: ssr.build?.rolldownOptions?.external } },
        }
      }

      // WORKAROUND  : `nuxt:ssr-styles` treats every non-client environment as the app's SSR build and shares state between them, which fails in a third environment.
      for (const plugin of (config.plugins as unknown[]).flat(Infinity as 1) as Array<
        Plugin | false | null | undefined
      >) {
        if (!plugin || plugin.name !== 'ssr-styles' || !plugin.applyToEnvironment) continue
        const original = plugin.applyToEnvironment
        plugin.applyToEnvironment = (environment) =>
          environment.name === ENVIRONMENT ? false : original(environment)
      }
    })

    nuxt.hook('nitro:config', (nitro) => {
      nitro.externals ||= {}
      nitro.externals.external = [...(nitro.externals.external || []), /@takumi-rs\/core/]
    })

    nuxt.options.alias['#trmnl/server'] = resolver.resolve('./runtime/server/index')
    nuxt.options.alias['#trmnl/render'] = resolver.resolve('./runtime/shared/render')

    addImports({ name: 'useTrmnlView', from: resolver.resolve('./runtime/app/view') })
    // Only resolves in screens: it reads the screens of the `trmnl` environment.
    addComponent({ name: 'TrmnlScreen', filePath: resolver.resolve('./runtime/app/TrmnlScreen') })

    addServerImports([
      { name: 'renderTrmnlScreen', from: resolver.resolve('./runtime/server/render') },
      { name: 'defineTrmnlSetupHandler', from: resolver.resolve('./runtime/server/handler/setup') },
      {
        name: 'defineTrmnlAliasHandler',
        from: resolver.resolve('./runtime/server/handler/dashboard'),
      },
      {
        name: 'defineTrmnlRedirectHandler',
        from: resolver.resolve('./runtime/server/handler/dashboard'),
      },
      { name: 'fetchTrmnlCloudScreen', from: resolver.resolve('./runtime/server/cloud') },
    ])

    const imagePath = options.imagePath ? `/${options.imagePath.replace(/^\/+|\/+$/g, '')}` : ''

    nuxt.options.runtimeConfig.trmnl = {
      screen: options.screen || scan()[0]?.replace(/\.vue$/, '') || '',
      refreshRate: options.refreshRate,
      dashboardToken: options.dashboardToken || '',
      playlist: options.playlist || [],
      cloudApiKey:
        options.cloudApiKey ||
        (nuxt.options.runtimeConfig.trmnl as { cloudApiKey?: string } | undefined)?.cloudApiKey ||
        '',
      imagePath,
    }
    if (imagePath) {
      addServerHandler({
        route: `${imagePath}/:name`,
        method: 'get',
        handler: resolver.resolve('./runtime/server/api/image'),
      })
    } else if (options.api) {
      throw new Error(
        '[nuxt-trmnl] `/api/display` links to the image route. Set `trmnl.api: false` as well, or give `trmnl.imagePath` a path.',
      )
    }

    if (options.api) {
      addServerHandler({
        route: '/api/display',
        method: 'get',
        handler: resolver.resolve('./runtime/server/api/display'),
      })
      addServerHandler({
        route: '/api/log',
        method: 'post',
        handler: resolver.resolve('./runtime/server/api/log'),
      })
      if (options.setup) {
        addServerHandler({
          route: '/api/setup',
          method: 'get',
          handler: resolver.resolve('./runtime/server/api/setup'),
        })
      }

      nuxt.hook('modules:done', () => {
        const files = nuxt.options._layers.flatMap((layer) => {
          const serverDir = resolver.resolve(
            layer.config.srcDir,
            layer.config.serverDir || 'server',
          )
          return [
            'api/setup',
            'api/setup.get',
            'api/setup/index',
            'api/setup/index.get',
            'routes/api/setup',
            'routes/api/setup.get',
          ].flatMap((name) =>
            ['ts', 'js', 'mjs'].map((extension) => `${serverDir}/${name}.${extension}`),
          )
        })
        if (
          files.some((file) => existsSync(file)) ||
          nuxt.options.serverHandlers.some((handler) => handler.route === '/api/setup')
        )
          return
        useLogger('nuxt-trmnl').warn(
          'No `/api/setup` route: devices cannot register. Create `server/api/setup.get.ts` with `export default defineTrmnlSetupHandler()`, or set `trmnl.setup: true` to accept every device.',
        )
      })
    }

    if (nuxt.options.dev) {
      addServerHandler({
        route: '/__trmnl__/:name',
        handler: resolver.resolve('./runtime/server/preview'),
      })
    }
  },
})
