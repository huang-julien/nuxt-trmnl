/** The path of a public file from its URL: without the query, nor the `baseURL` of the app. */
export function publicPath(url: string, baseURL: string) {
  const path = decode(url.replace(/[?#].*$/s, ''))
  const base = `/${baseURL.replace(/^\.?\/+|\/+$/g, '')}/`
  return path.startsWith(base) ? path.slice(base.length - 1) : path
}

function decode(path: string) {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}
