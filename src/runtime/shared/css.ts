const sheets = new Map<string, string>()
// the components that import a sheet, `undefined` standing for any other module
const importers = new Map<string, Set<string | undefined>>()

export function registerTrmnlCss(id: string, source: string) {
  sheets.set(id, source)
  return id
}

export function linkTrmnlCss(id: string, component?: string) {
  const known = importers.get(id)
  if (known) known.add(component)
  else importers.set(id, new Set([component]))
}

/**
 * CSS of the given components, in the order it was registered.
 * CSS that no component imports itself, such as Nuxt's `css` option, is always part of it.
 * `ids` is `ssrContext.modules`, which `@vitejs/plugin-vue` fills while rendering on a server.
 */
export function getTrmnlCss(ids: Iterable<string>) {
  const rendered = new Set<string | undefined>(ids).add(undefined)
  const out: string[] = []
  for (const [id, source] of sheets) {
    const components = importers.get(id)
    if (!components || [...components].some((component) => rendered.has(component)))
      out.push(source)
  }
  return out.join('\n')
}
