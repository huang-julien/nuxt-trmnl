const css = new Map<string, string>()

export function registerTrmnlCss(id: string, source: string) {
  css.set(id, source)
}

/**
 * CSS of the given components, or of every registered component when no ids are given.
 * `ids` is `ssrContext.modules`, which `@vitejs/plugin-vue` fills while rendering on a server.
 */
export function getTrmnlCss(ids?: Iterable<string>) {
  if (!ids) return [...css.values()].join('\n')
  const out: string[] = []
  for (const id of ids) {
    const source = css.get(id)
    if (source) out.push(source)
  }
  return out.join('\n')
}
