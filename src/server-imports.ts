import { createUnimport, scanDirExports } from 'unimport'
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
  /** Absolute paths of the screens directories. */
  dirs: string[]
  /** Absolute paths of the layer roots, by priority. */
  layers: string[]
  dev: boolean
}

/**
 * Makes the server's auto-imports (`server/utils`, and Nitro's own when they are on) available
 * in screens and in the server code they import.
 */
export function createServerImports(context: ServerImportsContext) {
  let source: Unimport | undefined
  let scan = async (): Promise<Import[]> => []
  let scanned: Import[] = []
  let refreshing = Promise.resolve(false)
  let injector: Unimport | undefined
  let screenInjector: Unimport | undefined
  let synced: Promise<void> | undefined
  let serverDirs: string[] = []
  let importDirs: string[] = []
  let appNames = async () => new Set<string>()
  let vite: ViteDevServer | undefined

  const available = async () =>
    ((await source?.getImports()) || []).filter((i) => !i.type && !i.disabled)

  const names = async () => [...new Set((await available()).map((i) => i.as ?? i.name))]

  const signature = async () => (await available()).map((i) => `${i.as ?? i.name}:${i.from}`).join()

  // the first layer wins, as in Nuxt: unimport gives all it scans the same priority
  const priorities = context.layers
    .map((root, index) => [`${root.replace(/\/$/, '')}/`, -index] as const)
    .sort(([a], [b]) => b.length - a.length)

  // replaced in one go: a reader never sees imports that are missing or have no priority
  const update = async () => {
    const imports = await scan()
    for (const i of imports) {
      const priority = priorities.find(([root]) => normalize(i.from).startsWith(root))?.[1]
      if (priority) i.priority ||= priority
    }
    scanned = imports
    await source?.modifyDynamicImports(() => imports)
  }

  const isScanned = (file: string) =>
    importDirs.some((dir) => normalize(file).startsWith(`${dir}/`))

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
    graph?.invalidateAll()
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
        if (!file.endsWith('.vue')) return
        if (!context.dirs.some((dir) => file.startsWith(`${dir}/`))) return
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
      })
      injector = createUnimport({ imports: [] })
      screenInjector = createUnimport({ imports: [], addons: { vueTemplate: true } })
      scan = () => scanDirExports(options.dirs || [], options.dirsScanOptions)
      await update()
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
      if (!source || !isScanned(path)) return false
      const run = async () => {
        const before = await signature()
        await update()
        if ((await signature()) === before) return false
        invalidate()
        return true
      }
      return (refreshing = refreshing.then(run, run))
    },
    async updateNitro(unimport: Unimport | undefined) {
      await unimport?.modifyDynamicImports((imports) => [
        ...imports.filter((i) => !isScanned(i.from)),
        ...scanned.map((i) => ({ ...i })),
      ])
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
