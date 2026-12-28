import { decode } from 'fast-png'

/** Screens of the fixture that are black when their CSS reaches the image, and where that CSS comes from. */
export const CSS_SCREENS = [
  ['<style module>', 'css-style-module'],
  ['a *.module.css file', 'css-module-file'],
  ['a stylesheet imported in a script', 'css-imported'],
  ['the `css` option of Nuxt', 'css-global'],
  ['a stylesheet two screens import', 'css-shared-a'],
  ['a stylesheet two screens import, from the other one', 'css-shared-b'],
] as const

/** Screens of the fixture that are black when their picture is drawn, and where it comes from. Vite inlines files under 4 KB. */
export const IMAGE_SCREENS = [
  ['a picture over 4 KB imported in a script', 'image-script'],
  ['a picture over 4 KB in a template', 'image-template'],
  ['a picture over 4 KB behind the `~` alias', 'image-alias'],
  ['a picture under 4 KB', 'image-small'],
  ['a picture of public/', 'image-public'],
  ['a picture of public/ behind a bound URL', 'image-public-bound'],
  ['a picture over 4 KB in a stylesheet', 'image-css'],
  ['a picture of public/ in a stylesheet', 'image-css-public'],
] as const

/** Screens of the fixture that throw while they render, where they throw, and a part of the error. */
export const THROWING_SCREENS = [
  ['in setup', 'throws-setup', 'THROWS_SETUP_MARKER'],
  ['after an await in setup', 'throws-async', 'THROWS_ASYNC_MARKER'],
  ['in its template', 'throws-template', 'title'],
  ['in a screen inside it', 'throws-nested', 'THROWS_SETUP_MARKER'],
] as const

/** Colour of the pixel in the middle of a PNG: `'black'`, `'white'`, or the byte it is in. */
export async function centrePixel(response: Response) {
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  const { width, height, depth, data } = decode(new Uint8Array(await response.arrayBuffer()))
  // rows of pixels of less than a byte are packed
  const row = Math.ceil((width * depth) / 8)
  const byte = data[Math.floor(height / 2) * row + Math.floor(row / 2)]
  return byte === 0 ? 'black' : byte === 255 ? 'white' : byte
}

/** Whether a PNG has a pixel that is not white. */
export async function hasInk(response: Response) {
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  const { data } = decode(new Uint8Array(await response.arrayBuffer()))
  return data.some((byte) => byte !== 255)
}
