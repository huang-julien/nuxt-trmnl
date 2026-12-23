import { relative } from 'node:path'
import type { Nuxt } from '@nuxt/schema'
import type { Plugin } from 'vite'

export const ENVIRONMENT = 'trmnl'
const SCREENS_ID = 'virtual:nuxt-trmnl/screens'
const STYLE_IMPORT_RE = /^import\s+(["'])([^"']+[?&]vue&type=style[^"']*)\1;?$/gm

const normalize = (path: string) => path.replace(/\\/g, '/')

export interface ScreenEnvironmentOptions {
  /** Absolute path of the screens directory. */
  dir: string
  /** Lists the screen files. Called again whenever the virtual module is invalidated. */
  scan: () => string[]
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

  return [
    {
      name: 'nuxt-trmnl:environment',
      config() {
        return {
          environments: {
            [ENVIRONMENT]: {
              consumer: 'server',
              define: {
                'import.meta.server': true,
                'import.meta.client': false,
                'import.meta.dev': nuxt.options.dev,
              },
              build: {
                ssr: true,
                outDir: options.outDir,
                emptyOutDir: true,
                copyPublicDir: false,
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
          ...options
            .scan()
            .map(
              (file) =>
                `  ${JSON.stringify(file.slice(0, -4))}: () => import(${JSON.stringify(`${options.dir}/${file}`)}),`,
            ),
          '}',
        ].join('\n')
      },
      // a screen was added or removed
      configureServer(server) {
        const invalidate = (file: string) => {
          if (!normalize(file).startsWith(`${options.dir}/`) || !file.endsWith('.vue')) return
          const graph = server.environments[ENVIRONMENT]?.moduleGraph
          const mod = graph?.getModuleById(`\0${SCREENS_ID}`)
          if (mod) graph!.invalidateModule(mod)
        }
        // Vite only watches its root, which is the app's source directory
        server.watcher.add(options.dir)
        server.watcher.on('add', invalidate).on('unlink', invalidate)
      },
    },
    {
      // Vite drops CSS from server builds. Each component's style imports are swapped for
      // `?inline` ones and registered under the id plugin-vue adds to `ssrContext.modules`,
      // so the renderer can pick the CSS of exactly the components a screen rendered.
      name: 'nuxt-trmnl:style',
      enforce: 'post',
      applyToEnvironment: isScreenEnvironment,
      transform(code, id) {
        const [file, query] = normalize(id).split('?') as [string, string | undefined]
        if (query || !file.endsWith('.vue')) return
        return inlineStyles(
          code,
          normalize(relative(this.environment.config.root, file)),
          options.cssRegistry,
        )
      },
    },
  ]
}

export function clientStylePlugin(
  options: Pick<ScreenEnvironmentOptions, 'dir' | 'cssRegistry'>,
): Plugin {
  return {
    name: 'nuxt-trmnl:client-style',
    enforce: 'post',
    transform(code, id) {
      const [file, query] = normalize(id).split('?') as [string, string | undefined]
      if (query || !file.endsWith('.vue') || !file.startsWith(`${options.dir}/`)) return
      return inlineStyles(code, file, options.cssRegistry)
    },
  }
}

function inlineStyles(code: string, key: string, cssRegistry: string) {
  const imports: string[] = []
  const rewritten = code.replace(STYLE_IMPORT_RE, (_match, _quote, specifier: string) => {
    // `inline` has to come before `lang.css`: Vite detects CSS by how the id ends
    imports.push(
      `import __trmnl_css_${imports.length} from ${JSON.stringify(specifier.replace(/&lang\./, '&inline&lang.'))}`,
    )
    return ''
  })
  if (!imports.length) return

  return {
    code: [
      rewritten,
      ...imports,
      `import { registerTrmnlCss } from ${JSON.stringify(cssRegistry)}`,
      `registerTrmnlCss(${JSON.stringify(key)}, [${imports.map((_, index) => `__trmnl_css_${index}`).join(', ')}].join('\\n'))`,
    ].join('\n'),
    map: null,
  }
}
