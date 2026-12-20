// TODO: collect CSS per screen. All registered CSS is currently sent to the renderer,
// so unscoped class names from two screens can collide.
const css = new Map<string, string>()

export function registerTrmnlCss(file: string, source: string) {
  css.set(file, source)
}

export function getTrmnlCss() {
  return [...css.values()].join('\n')
}
