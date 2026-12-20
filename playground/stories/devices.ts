/**
 * Panels the simulator can imitate.
 * `width` and `height` are physical pixels, `depth` is bits per pixel.
 */
export const devices = {
  'og': { label: 'TRMNL OG (1-bit)', width: 800, height: 480, depth: 1, devicePixelRatio: 1 },
  'og-2bit': { label: 'TRMNL OG (2-bit)', width: 800, height: 480, depth: 2, devicePixelRatio: 1 },
  'x': { label: 'TRMNL X (4-bit)', width: 1872, height: 1404, depth: 4, devicePixelRatio: 1.8 },
} as const satisfies Record<string, {
  label: string
  width: number
  height: number
  depth: 1 | 2 | 4
  devicePixelRatio: number
}>

export type DeviceName = keyof typeof devices
