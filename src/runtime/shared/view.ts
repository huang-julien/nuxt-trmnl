/** The part of the display a screen fills. The names are those of the TRMNL framework's views. */
export type TrmnlView = 'full' | 'half-horizontal' | 'half-vertical' | 'quadrant'

export interface TrmnlScreenView {
  /** `'full'` for a screen on its own; inside `<TrmnlScreen>`, `'half-horizontal'` (as wide as the display), `'half-vertical'` (as high) or `'quadrant'`. */
  view: TrmnlView
  /** Width of the area the screen fills, in CSS pixels. */
  width: number
  /** Height of the area the screen fills, in CSS pixels. */
  height: number
}

export const TRMNL_VIEW_KEY = 'nuxt-trmnl:view'
