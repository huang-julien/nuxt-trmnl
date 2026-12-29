import { existsSync, readdirSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveModulePath } from 'exsolve'
import type { Nuxt } from '@nuxt/schema'
import type { Plugin } from 'vite'
import {
  addComponent,
  addImports,
  addServerHandler,
  addServerImports,
  addServerTemplate,
  addTemplate,
  addTypeTemplate,
  createResolver,
  defineNuxtModule,
  isNuxtMajorVersion,
  updateTemplates,
} from '@nuxt/kit'
import { ENVIRONMENT, screenEnvironmentPlugins } from './build'
import { createDevBridge } from './dev-bridge'
import type { PublicAssetsDir } from './dev-bridge'
import { DEV_SERVER_IMPORTS_URL, SERVER_IMPORTS_ID, createServerImports } from './server-imports'

export type { TrmnlDevice } from './runtime/server/device'
export type { TrmnlDisplayScreen } from './runtime/server/handler/display'
export type {
  TrmnlPlaylistCloud,
  TrmnlPlaylistItem,
  TrmnlPlaylistOptions,
  TrmnlPlaylistScreen,
  TrmnlPlaylistStorage,
} from './runtime/server/playlist'
export type { TrmnlScreenError } from './runtime/shared/error'
export type { TrmnlScreenView, TrmnlView } from './runtime/shared/view'

export interface ModuleOptions {
  /**
   * Directory scanned for screens, relative to the root of the app and of each layer it extends.
   * Screens are compiled in a Vite environment of their own.
   * @default 'screens'
   */
  dir: string
  /**
   * API key of the device on trmnl.com whose dashboard `{ cloud: true }` items of `nextTrmnlPlaylistScreen()` show.
   * A shortcut for `runtimeConfig.trmnl.cloudApiKey`: set either, or `NUXT_TRMNL_CLOUD_API_KEY`.
   */
  cloudApiKey?: string
  /**
   * Seconds a device sleeps between two `/api/display` calls, unless the display handler says otherwise.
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
   * Path of the route that serves the images `defineTrmnlDisplayHandler()` and `defineTrmnlRedirectHandler()` link to.
   * It answers only to the signed URLs they give out. `false` skips the route: both handlers answer 500 then.
   * @default '/api/trmnl/image'
   */
  imagePath: string | false
  /**
   * Whether a device is sent an error screen in place of a screen that throws while it renders.
   * The screen is `error.vue` of the `dir` directory, or the module's own.
   *
   * @default true
   * @remarks `false` leaves the device on the image it has, and the Alias, Redirect and image routes answer 500.
   */
  errorScreen: boolean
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
    imagePath: '/api/trmnl/image',
    refreshRate: 900,
    errorScreen: true,
  },
  async setup(options, nuxt) {
    if (isNuxtMajorVersion(4, nuxt) && !nuxt.options.experimental.viteEnvironmentApi) {
      throw new Error(
        '[nuxt-trmnl] Screens are compiled in a dedicated Vite environment. Set `experimental.viteEnvironmentApi: true` in your Nuxt config.',
      )
    }

    const resolver = createResolver(import.meta.url)
    const dirs = screenDirs(nuxt, options.dir)
    const outDir = normalize(resolver.resolve(nuxt.options.buildDir, 'dist/trmnl'))
    const entry = normalize(resolver.resolve('./runtime/screens/entry'))

    const cssRegistry = normalize(resolver.resolve('./runtime/shared/css'))

    const plugins = screenEnvironmentPlugins(nuxt, {
      dirs,
      scan: () => scanScreens(dirs),
      entry,
      cssRegistry,
      outDir,
    })

    const serverImports = createServerImports({
      dirs,
      layers: nuxt.options._layers.map((layer) => normalize(layer.config.rootDir)),
      dev: nuxt.options.dev,
    })
    plugins.push(...serverImports.plugins)
    let reloadServer = async () => {}
    let publicAssets: PublicAssetsDir[] = []
    let publicAssetsModule = ''
    nuxt.hook('nitro:init', (nitro) => {
      publicAssets = nitro.options.publicAssets
      publicAssetsModule = publicAssetsContents(nuxt.options._nitroMajor === 3, nitro.options)
      reloadServer = async () => {
        await serverImports.updateNitro(nitro.unimport)
        await (nitro.hooks.callHook as (name: string) => Promise<void>)(
          nuxt.options._nitroMajor === 3 ? 'build:reload' : 'rollup:reload',
        )
      }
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
    addTypeTemplate(
      {
        filename: 'types/trmnl-import-meta.d.ts',
        getContents: () =>
          [
            'declare global {',
            '  interface ImportMeta {',
            '    /** Whether the code runs in the render of a TRMNL screen. */',
            '    readonly trmnl: boolean',
            '  }',
            '}',
            'export {}',
          ].join('\n'),
      },
      { nuxt: true, nitro: true, shared: true },
    )
    nuxt.hook('builder:watch', async (_event, path) => {
      if (!(await serverImports.refresh(resolver.resolve(nuxt.options.srcDir, path)))) return
      await updateTemplates({ filter: (template) => template.filename === types.filename })
      await reloadServer()
    })
    nuxt.hook('prepare:types', ({ tsConfig }) => {
      const buildDir = nuxt.options.buildDir
      tsConfig.include ||= []
      tsConfig.include.push(
        ...dirs.map((dir) => normalize(relative(buildDir, `${dir}/**/*`))),
        normalize(relative(buildDir, types.dst)),
      )
    })

    nuxt.options.nitro.alias ||= {}
    if (nuxt.options.dev) {
      const bridge = await createDevBridge({
        baseURL: nuxt.options.app.baseURL,
        publicAssets: () => publicAssets,
      })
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
      nuxt.options.nitro.alias['#trmnl/screens'] = resolver.resolve('./runtime/server/dev/screens')
      nuxt.options.nitro.alias['#trmnl/assets'] = resolver.resolve('./runtime/server/dev/assets')
    } else {
      nuxt.options.nitro.alias['#trmnl/screens'] = `${outDir}/screens.mjs`
      nuxt.options.nitro.alias['#trmnl/assets'] = resolver.resolve('./runtime/server/render/assets')

      addServerTemplate({
        filename: '#trmnl/public-assets',
        getContents: () => publicAssetsModule,
      })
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
      nitro.replace = { ...nitro.replace, 'import.meta.trmnl': 'false' }
    })

    nuxt.options.alias['#trmnl/server'] = resolver.resolve('./runtime/server/index')

    addImports({ name: 'useTrmnlView', from: resolver.resolve('./runtime/app/view') })
    // Only resolves in screens: it reads the screens of the `trmnl` environment.
    addComponent({ name: 'TrmnlScreen', filePath: resolver.resolve('./runtime/app/TrmnlScreen') })

    addServerImports([
      { name: 'renderTrmnlScreen', from: resolver.resolve('./runtime/server/render/screen') },
      { name: 'defineTrmnlSetupHandler', from: resolver.resolve('./runtime/server/handler/setup') },
      {
        name: 'defineTrmnlDisplayHandler',
        from: resolver.resolve('./runtime/server/handler/display'),
      },
      { name: 'defineTrmnlLogHandler', from: resolver.resolve('./runtime/server/handler/log') },
      { name: 'createTrmnlApiKey', from: resolver.resolve('./runtime/server/device') },
      { name: 'deriveTrmnlApiKey', from: resolver.resolve('./runtime/server/device') },
      { name: 'isSameTrmnlApiKey', from: resolver.resolve('./runtime/server/device') },
      { name: 'nextTrmnlPlaylistScreen', from: resolver.resolve('./runtime/server/playlist') },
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
      refreshRate: options.refreshRate,
      dashboardToken: options.dashboardToken || '',
      cloudApiKey:
        options.cloudApiKey ||
        (nuxt.options.runtimeConfig.trmnl as { cloudApiKey?: string } | undefined)?.cloudApiKey ||
        '',
      imagePath,
      errorScreen: options.errorScreen,
    }
    if (imagePath) {
      addServerHandler({
        route: `${imagePath}/:name`,
        method: 'get',
        handler: resolver.resolve('./runtime/server/api/image'),
      })
    }

    if (nuxt.options.dev) {
      addServerHandler({
        route: '/__trmnl__/:name',
        handler: resolver.resolve('./runtime/server/dev/preview'),
      })
    }
  },
})

function screenDirs(nuxt: Nuxt, appDir: string) {
  const { rootDir, _layers } = nuxt.options
  const dirs = _layers.map(({ config }) => {
    const own = (config as { trmnl?: Partial<ModuleOptions> }).trmnl?.dir
    return normalize(resolve(config.rootDir, (config.rootDir !== rootDir && own) || appDir))
  })
  return [...new Set(dirs)]
}

function scanScreens(dirs: string[]) {
  // the last entry of a name wins: the app's directory goes last
  return new Map(
    dirs
      .toReversed()
      .flatMap((dir) =>
        (existsSync(dir) ? readdirSync(dir) : [])
          .filter((file) => file.endsWith('.vue'))
          .map((file) => [file.slice(0, -4), `${dir}/${file}`] as const),
      ),
  )
}

function publicAssetsContents(
  isNitro3: boolean,
  { baseURL, serveStatic }: { baseURL: string; serveStatic?: unknown },
) {
  if (isNitro3 && !serveStatic) {
    return [
      'export const manifest = {}',
      'export const readAsset = () => undefined',
      'export const baseURL = "/"',
    ].join('\n')
  }
  const prefix = isNitro3 ? '#nitro/virtual' : '#nitro-internal-virtual'
  return [
    `export { default as manifest } from '${prefix}/public-assets-data'`,
    `export { readAsset } from '${prefix}/public-assets'`,
    `export const baseURL = ${JSON.stringify(isNitro3 ? baseURL : '/')}`,
  ].join('\n')
}
