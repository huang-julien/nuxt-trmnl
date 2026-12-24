import { inject } from 'vue'
import { TRMNL_VIEW_KEY } from '../shared/view'
import type { TrmnlScreenView } from '../shared/view'

/**
 * The area the screen is rendered in: the whole display with `view: 'full'` on its own, or the part
 * a `<TrmnlScreen>` gave it. `width` and `height` are in CSS pixels.
 * Call it in the `setup` of a screen or of a component it renders.
 */
export function useTrmnlView(): TrmnlScreenView {
  return inject<TrmnlScreenView>(TRMNL_VIEW_KEY, { view: 'full', width: 800, height: 480 })
}
