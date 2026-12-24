import { defineComponent, h, provide } from 'vue'
import type { Component, PropType } from 'vue'
// @ts-expect-error virtual file, of the `trmnl` Vite environment
import { screens } from 'virtual:nuxt-trmnl/screens'
import type { TrmnlScreenView, TrmnlView } from '../shared/view'
import { TRMNL_VIEW_KEY } from '../shared/view'
import { useTrmnlView } from './view'

/**
 * A screen inside another: `<TrmnlScreen name="weather" view="quadrant" />`.
 * It renders a box of the size `view` stands for, a half or a quarter of the area the parent screen fills and the screen inside reads that size with `useTrmnlView()`.
 * `width` and `height`, in CSS pixels, replace the size `view` gives, for a layout with gaps or uneven parts.
 */
export default defineComponent({
  name: 'TrmnlScreen',
  props: {
    /** Name of a screen of the `dir` directory. */
    name: { type: String, required: true },
    /** Props passed to the screen. */
    props: { type: Object as PropType<Record<string, unknown>>, default: undefined },
    /** @default the view of the parent screen */
    view: { type: String as PropType<TrmnlView>, default: undefined },
    width: { type: Number, default: undefined },
    height: { type: Number, default: undefined },
  },
  async setup(props) {
    const parent = useTrmnlView()
    const view = props.view || parent.view
    const area: TrmnlScreenView = {
      view,
      width:
        props.width ??
        (props.view === 'half-vertical' || props.view === 'quadrant'
          ? parent.width / 2
          : parent.width),
      height:
        props.height ??
        (props.view === 'half-horizontal' || props.view === 'quadrant'
          ? parent.height / 2
          : parent.height),
    }
    provide(TRMNL_VIEW_KEY, area)

    const load = (screens as Record<string, () => Promise<{ default: Component }>>)[props.name]
    if (!load) console.warn(`[nuxt-trmnl] <TrmnlScreen>: there is no screen named "${props.name}".`)
    const screen = load && (await load()).default

    return () =>
      h(
        'div',
        {
          style: {
            display: 'flex',
            flex: 'none',
            overflow: 'hidden',
            width: `${area.width}px`,
            height: `${area.height}px`,
          },
        },
        screen ? h(screen, props.props) : undefined,
      )
  },
})
