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

/** Colour of the pixel in the middle of a PNG: `'black'`, `'white'`, or the byte it is in. */
export async function centrePixel(response: Response) {
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
  const { width, height, depth, data } = decode(new Uint8Array(await response.arrayBuffer()))
  // rows of pixels of less than a byte are packed
  const row = Math.ceil((width * depth) / 8)
  const byte = data[Math.floor(height / 2) * row + Math.floor(row / 2)]
  return byte === 0 ? 'black' : byte === 255 ? 'white' : byte
}
