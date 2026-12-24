import { createUnimport } from 'unimport'
import type { Import, Unimport, UnimportOptions } from 'unimport'
import type { Plugin, ViteDevServer } from 'vite'
import { ENVIRONMENT } from './build'

const VIRTUAL_ID = 'virtual:nuxt-trmnl/server-imports'
/** Left as is in the screens' build output: a Nitro virtual module that re-exports the server's `#imports`. */
export const SERVER_IMPORTS_ID = '#trmnl/nitro-imports'
/** Stands for the server's `#imports` in dev: the module runner hands it to the Nitro dev server. */
export const DEV_SERVER_IMPORTS_URL = 'data:text/javascript,/* nuxt-trmnl: server imports */'

const normalize = (path: string) => path.replace(/\\/g, '/')

export type ServerImportsOptions = Pick<
  UnimportOptions,
  'presets' | 'imports' | 'dirs' | 'dirsScanOptions'
> & { autoImport?: boolean }

export interface ServerImportsContext {
  /** Absolute path of the screens directory. */
  dir: string
  dev: boolean
}

/**
 * Makes the server's auto-imports (`server/utils`, and Nitro's own when they are on) available
 * in screens and in the server code they import. A screen never bundles them: it reads them
 * from the server's `#imports`, so it shares the instances the server routes use.
 */
export function createServerImports(context: ServerImportsContext) {
  let source: Unimport | undefined
  let injector: Unimport | undefined
  let screenInjector: Unimport | undefined
  let synced: Promise<void> | undefined
  let serverDirs: string[] = []
  let importDirs: string[] = []
  let appNames = async () => new Set<string>()
  let vite: ViteDevServer | undefined

  const names = async () => {
    if (!source) return []
    const all = (await source.getImports()).filter((i) => !i.type && !i.disabled)
    return [...new Set(all.map((i) => i.as ?? i.name))]
  }

  // read on first use: the app's auto-imports are only all known once the build starts
  const sync = () =>
    (synced ??= (async () => {
      const exported = (await names()).map((name) => ({ name, from: VIRTUAL_ID }))
      const taken = await appNames()
      await injector?.modifyDynamicImports(() => exported)
      await screenInjector?.modifyDynamicImports(() => exported.filter((i) => !taken.has(i.name)))
    })())

  const invalidate = () => {
    synced = undefined
    const graph = vite?.environments[ENVIRONMENT]?.moduleGraph
    const mod = graph?.getModuleById(`\0${VIRTUAL_ID}`)
    if (mod) graph!.invalidateModule(mod)
  }

  const inject = async (unimport: Unimport | undefined, code: string, id: string) => {
    if (!unimport) return
    await sync()
    const { s } = await unimport.injectImports(code, id)
    if (!s.hasChanged()) return
    return { code: s.toString(), map: s.generateMap({ hires: true }) }
  }

  const isScreenEnvironment = (environment: { name: string }) => environment.name === ENVIRONMENT

  const plugins: Plugin[] = [
    {
      name: 'nuxt-trmnl:server-imports',
      applyToEnvironment: isScreenEnvironment,
      configureServer(server) {
        vite = server
      },
      resolveId(id) {
        if (id === VIRTUAL_ID) return `\0${VIRTUAL_ID}`
        if (id === SERVER_IMPORTS_ID && !context.dev) return { id, external: true }
      },
      async load(id) {
        if (id !== `\0${VIRTUAL_ID}`) return
        const exported = await names()
        if (!exported.length) return 'export {}'
        return `export { ${exported.join(', ')} } from ${JSON.stringify(context.dev ? DEV_SERVER_IMPORTS_URL : SERVER_IMPORTS_ID)}`
      },
    },
    {
      // Server code a screen imports: the server's auto-imports go in before the app's.
      name: 'nuxt-trmnl:server-imports:server',
      enforce: 'pre',
      applyToEnvironment: isScreenEnvironment,
      transform(code, id) {
        const file = normalize(id).split('?')[0]!
        if (!/\.[cm]?[jt]sx?$/.test(file)) return
        if (!serverDirs.some((dir) => file.startsWith(`${dir}/`))) return
        return inject(injector, code, id)
      },
    },
    {
      // Screens: the app's auto-imports keep their names, the server's fill in the rest.
      name: 'nuxt-trmnl:server-imports:screens',
      enforce: 'post',
      applyToEnvironment: isScreenEnvironment,
      transform(code, id) {
        const [file, query] = normalize(id).split('?') as [string, string | undefined]
        if (!file.startsWith(`${context.dir}/`) || !file.endsWith('.vue')) return
        if (query && !/\btype=(?:script|template)\b/.test(query)) return
        return inject(screenInjector, code, id)
      },
    },
  ]

  return {
    plugins,
    /** Call once Nitro is set up, with its `imports` option and the directories it scans. */
    async use(options: ServerImportsOptions | false | undefined, scanDirs: string[]) {
      serverDirs = scanDirs.map((dir) => normalize(dir).replace(/\/$/, ''))
      if (!options || options.autoImport === false) return
      importDirs = (options.dirs || []).map((dir) =>
        normalize(typeof dir === 'string' ? dir : dir.glob).replace(/\/\*.*$/, ''),
      )
      source = createUnimport({
        presets: options.presets,
        imports: options.imports,
        dirs: options.dirs,
        dirsScanOptions: options.dirsScanOptions,
      })
      injector = createUnimport({ imports: [] })
      screenInjector = createUnimport({ imports: [], addons: { vueTemplate: true } })
      await source.init()
    },
    /** The app's auto-imports: they keep their name in a screen, and in its types. */
    useAppImports(getImports: () => Promise<Import[]>) {
      appNames = async () => new Set((await getImports()).map((i) => i.as ?? i.name))
    },
    /**
     * A file changed: scan again when it is one the server auto-imports from.
     * Resolves to `true` when that changed what the server auto-imports.
     */
    async refresh(path: string) {
      const file = normalize(path)
      if (!source || !importDirs.some((dir) => file.startsWith(`${dir}/`))) return false
      const before = (await names()).join()
      source.clearDynamicImports()
      await source.init()
      if ((await names()).join() === before) return false
      invalidate()
      return true
    },
    /** Global declarations of the server auto-imports a screen can use. */
    async declarations(resolvePath: (i: Import) => string | undefined) {
      if (!source) return 'export {}\n'
      const taken = await appNames()
      const imports = (await source.getImports()).filter(
        (i) => !i.type && !i.disabled && !taken.has(i.as ?? i.name),
      )
      const declared = createUnimport({ imports, addons: { vueTemplate: true } })
      return `${await declared.generateTypeDeclarations({ resolvePath })}\n`
    },
  }
}
