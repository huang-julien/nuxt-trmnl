import { defineComponent, h } from 'vue'
import type { PropType } from 'vue'
import type { TrmnlScreenError } from '../shared/error'

/**
 * The default error screen
 * A `screens/error.vue` replaces it, and gets the same props.
 */
export default defineComponent({
  name: 'TrmnlErrorScreen',
  props: {
    /** Name of the screen that failed. */
    screen: { type: String, default: undefined },
    error: { type: Object as PropType<TrmnlScreenError>, default: undefined },
  },
  setup(props) {
    return () =>
      h(
        'div',
        {
          style: {
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
            padding: '32px',
            overflow: 'hidden',
            background: '#fff',
            color: '#000',
          },
        },
        [
          h('div', { style: { fontSize: '40px', fontWeight: 700 } }, 'Screen error'),
          props.screen
            ? h('div', { style: { fontSize: '24px', marginTop: '8px' } }, props.screen)
            : undefined,
          h(
            'div',
            { style: { fontSize: '20px', marginTop: '24px', lineClamp: 4, overflow: 'hidden' } },
            [props.error?.statusCode, props.error?.message].filter(Boolean).join(' '),
          ),
        ],
      )
  },
})
