import type { Nuxt } from '@nuxt/schema'
import vue from '@vitejs/plugin-vue'

const STYLE_RE = /[?&]vue&type=style/

/**
 * Compiling `.vue` screens for the server is the one step with no portable Nuxt API,
 * so everything builder-specific lives in this file.
 */
export function setupScreenCompiler(nuxt: Nuxt, options: { cssRegistry: string }) {
  const stylePlugin = {
    name: 'nuxt-trmnl:vue-style',
    transform(code: string, id: string) {
      if (!STYLE_RE.test(id)) return
      return {
        code: `import { registerTrmnlCss } from ${JSON.stringify(options.cssRegistry)}\nregisterTrmnlCss(${JSON.stringify(id.split('?')[0]!.replace(/\\/g, '/'))}, ${JSON.stringify(code)})`,
        map: null,
        // server bundlers tree-shake side-effect-only imports otherwise
        moduleSideEffects: true,
        // rolldown infers CSS from the `.css` id and refuses to bundle it
        moduleType: 'js',
      }
    },
  }

  // Called by the Nitro server builder, with rollup on Nitro v2 and rolldown on Nitro v3.
  // A server built through a Vite environment would need a Vite plugin here instead.
  nuxt.hook('nitro:config', (nitro) => {
    nitro.rollupConfig ||= {} as NonNullable<typeof nitro.rollupConfig>
    const existing = [nitro.rollupConfig!.plugins].flat().filter(Boolean)
    nitro.rollupConfig!.plugins = [
      forceSSR(vue({ isProduction: !nuxt.options.dev })),
      stylePlugin,
      ...existing,
    ] as typeof nitro.rollupConfig.plugins

    // the native Takumi binding cannot be bundled
    nitro.externals ||= {}
    nitro.externals.external = [...(nitro.externals.external || []), /@takumi-rs\/core/]
  })
}

/**
 * `@vitejs/plugin-vue` only emits SSR render functions when told the build is SSR.
 * Rollup has no such flag, so it is forced here.
 * NOTE: this relies on the plugin's hook signature, which is not a public contract.
 */
function forceSSR(plugin: any) {
  for (const hook of ['transform', 'load'] as const) {
    const original = plugin[hook]
    const handler = typeof original === 'function' ? original : original?.handler
    if (!handler) continue
    const wrapped = function (this: unknown, ...args: unknown[]) {
      args[hook === 'transform' ? 2 : 1] = { ssr: true }
      return handler.apply(this, args)
    }
    plugin[hook] = typeof original === 'function' ? wrapped : { ...original, handler: wrapped }
  }
  return plugin
}
