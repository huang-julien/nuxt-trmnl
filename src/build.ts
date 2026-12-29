import { join, relative } from 'node:path'
import type { Nuxt } from '@nuxt/schema'
import type { Plugin } from 'vite'

export const ENVIRONMENT = 'trmnl'
const SCREENS_ID = 'virtual:nuxt-trmnl/screens'
const CSS_RE = /\.(?:css|less|sass|scss|styl|stylus|pcss|postcss|sss)(?:$|\?)/
const CSS_SPECIFIER_RE = /\.(?:css|less|sass|scss|styl|stylus|pcss|postcss|sss)["'?]/
// requests Vite answers with something else than a stylesheet
const NOT_A_SHEET_RE = /[?&](?:raw|url|inline|direct|worker|sharedworker)\b/
const ALIAS_RE = /^([~@]{1,2})\/(.*)$/
const CSS_ALIAS_RE = /(?<=["'(])[~@]{1,2}\/[^"')]*/g

const normalize = (path: string) => path.replace(/\\/g, '/')
const isSheet = (id: string) => CSS_RE.test(id) && !NOT_A_SHEET_RE.test(id)

export interface ScreenEnvironmentOptions {
  /** Absolute paths of the screens directories. */
  dirs: string[]
  /** Maps screen names to their files. Called again whenever the virtual module is invalidated. */
  scan: () => Map<string, string>
  /** Module evaluated in the environment: renders a screen to HTML and CSS. */
  entry: string
  /** Module holding the CSS registry. */
  cssRegistry: string
  /** Where the production build of the environment is written. */
  outDir: string
}

/**
 * Screens get a Vite environment of their own. It has its own module graph, so a screen
 * cannot end up in the client bundle or in the app's SSR entry, and it is compiled by the
 * app's own `@vitejs/plugin-vue`, as SSR, because the environment's consumer is a server.
 */
export function screenEnvironmentPlugins(nuxt: Nuxt, options: ScreenEnvironmentOptions): Plugin[] {
  const isScreenEnvironment = (environment: { name: string }) => environment.name === ENVIRONMENT
  const sheets = new Map<string, string>()
  const resolveLayerAlias = layerAliasResolver(nuxt)

  return [
    {
      name: 'nuxt-trmnl:environment',
      config() {
        return {
          define: { 'import.meta.trmnl': false },
          environments: {
            [ENVIRONMENT]: {
              consumer: 'server',
              define: {
                'import.meta.server': true,
                'import.meta.client': false,
                'import.meta.dev': nuxt.options.dev,
                'import.meta.trmnl': true,
              },
              build: {
                ssr: true,
                outDir: options.outDir,
                emptyOutDir: true,
                copyPublicDir: false,
                // no browser asks for the file: the renderer needs its bytes
                assetsInlineLimit: () => true,
                rolldownOptions: {
                  input: { screens: options.entry },
                  output: {
                    entryFileNames: '[name].mjs',
                    chunkFileNames: '[name]-[hash].mjs',
                    format: 'module',
                  },
                },
              },
            },
          },
        }
      },
    },
    {
      name: 'nuxt-trmnl:screens',
      applyToEnvironment: isScreenEnvironment,
      resolveId(id) {
        if (id === SCREENS_ID) return `\0${SCREENS_ID}`
      },
      load(id) {
        if (id !== `\0${SCREENS_ID}`) return
        return [
          'export const screens = {',
          ...[...options.scan()].map(
            ([name, file]) => `  ${JSON.stringify(name)}: () => import(${JSON.stringify(file)}),`,
          ),
          '}',
        ].join('\n')
      },
      // a screen was added or removed
      configureServer(server) {
        const invalidate = (file: string) => {
          if (!file.endsWith('.vue')) return
          if (!options.dirs.some((dir) => normalize(file).startsWith(`${dir}/`))) return
          const graph = server.environments[ENVIRONMENT]?.moduleGraph
          const mod = graph?.getModuleById(`\0${SCREENS_ID}`)
          if (mod) graph!.invalidateModule(mod)
        }
        // Vite only watches its root, which is the app's source directory
        server.watcher.add(options.dirs)
        server.watcher.on('add', invalidate).on('unlink', invalidate)
      },
    },
    {
      // Nuxt only does this for the files of a layer's source directory: `screens/` is next to `app/`.
      name: 'nuxt-trmnl:layer-aliases',
      enforce: 'pre',
      applyToEnvironment: isScreenEnvironment,
      resolveId: {
        order: 'pre',
        handler(id, importer) {
          const path = importer && resolveLayerAlias(id, importer)
          if (path) return this.resolve(path, importer, { skipSelf: true })
        },
      },
      transform(code, id) {
        if (!CSS_RE.test(id)) return
        const resolved = code.replace(CSS_ALIAS_RE, (path) => resolveLayerAlias(path, id) ?? path)
        if (resolved !== code) return { code: resolved, map: null }
      },
    },
    {
      // runs between `vite:css`, which compiles a stylesheet, and `vite:css-post`, which drops it from server builds
      name: 'nuxt-trmnl:css',
      applyToEnvironment: isScreenEnvironment,
      transform(code, id) {
        if (isSheet(id)) sheets.set(id, code)
      },
    },
    {
      // Each stylesheet registers itself, and each module that imports one says so. A component does it under the
      // id plugin-vue adds to `ssrContext.modules`, so a screen gets the CSS of exactly what it rendered.
      name: 'nuxt-trmnl:css-register',
      enforce: 'post',
      applyToEnvironment: isScreenEnvironment,
      transform(code, id) {
        const { root } = this.environment.config
        if (isSheet(id)) {
          const key = normalize(relative(root, id))
          return {
            code: [
              code,
              `import { registerTrmnlCss } from ${JSON.stringify(options.cssRegistry)}`,
              `export const __trmnlCss = registerTrmnlCss(${JSON.stringify(key)}, ${JSON.stringify(sheets.get(id) ?? '')})`,
            ].join('\n'),
            map: null,
            moduleSideEffects: 'no-treeshake',
          }
        }
        if (!CSS_SPECIFIER_RE.test(code)) return

        const specifiers = new Set<string>()
        for (const node of this.parse(code).body) {
          if ('source' in node && node.source && isSheet(node.source.value))
            specifiers.add(node.source.value)
        }
        if (!specifiers.size) return

        const file = normalize(id).split('?')[0]!
        const component = file.endsWith('.vue')
          ? JSON.stringify(normalize(relative(root, file)))
          : 'undefined'
        // Reading an export also keeps Vite from removing a chunk that only holds CSS.
        return {
          code: [
            code,
            `import { linkTrmnlCss } from ${JSON.stringify(options.cssRegistry)}`,
            ...[...specifiers].flatMap((specifier, index) => [
              `import { __trmnlCss as __trmnlCss${index} } from ${JSON.stringify(specifier)}`,
              `linkTrmnlCss(__trmnlCss${index}, ${component})`,
            ]),
          ].join('\n'),
          map: null,
        }
      },
    },
  ]
}

function layerAliasResolver(nuxt: Nuxt) {
  const layers = nuxt.options._layers
    .map((layer) => {
      const { rootDir, srcDir = rootDir, alias } = layer.config
      const aliases: Record<string, string> = {
        '~': alias?.['~'] || srcDir,
        '@': alias?.['@'] || srcDir,
        '~~': alias?.['~~'] || rootDir,
        '@@': alias?.['@@'] || rootDir,
      }
      return {
        root: `${normalize(rootDir).replace(/\/$/, '')}/`,
        aliases,
        isApp: rootDir === nuxt.options.rootDir,
      }
    })
    .sort((a, b) => b.root.length - a.root.length)

  return (id: string, importer: string) => {
    const [, alias, path] = ALIAS_RE.exec(id) || []
    if (!alias || nuxt.options.experimental.localLayerAliases === false) return
    const layer = layers.find(({ root }) => normalize(importer).startsWith(root))
    const dir = layer && !layer.isApp && layer.aliases[alias]
    return dir ? normalize(join(dir, path!)) : undefined
  }
}
