<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { devices, type DeviceName } from './devices'

const props = withDefaults(
  defineProps<{
    /** Name of a screen of `screens/`. */
    screen: string
    /** Panel to imitate. */
    device?: DeviceName
    /** Bits per pixel. `device` uses the panel's own depth. */
    depth?: 'device' | 1 | 2 | 4
    /** Props passed to the screen component. */
    screenProps?: Record<string, unknown>
    /** Largest on-screen width of the panel, in CSS pixels. Larger panels are scaled down. */
    maxWidth?: number
    /** Tint the image like an e-ink panel instead of showing pure black on pure white. */
    paper?: boolean
  }>(),
  {
    device: 'og-2bit',
    depth: 'device',
    maxWidth: 800,
    paper: true,
  },
)

const panel = computed(() => devices[props.device])
const depth = computed(() => (props.depth === 'device' ? panel.value.depth : props.depth))
const displayWidth = computed(() => Math.min(props.maxWidth, panel.value.width))

const src = ref<string>()
const info = ref<{ bytes: number; ms: number }>()
const error = shallowRef<unknown>()
let run = 0

async function renderScreen() {
  const current = ++run
  const started = performance.now()
  try {
    const data = await fetchScreen()
    // a newer render started while this one ran
    if (current !== run) return
    release()
    src.value = URL.createObjectURL(data)
    info.value = { bytes: data.size, ms: Math.round(performance.now() - started) }
    error.value = undefined
  } catch (cause) {
    if (current !== run) return
    console.error(cause)
    error.value = cause
  }
}

/** The image of the Nuxt dev server, which also serves Storybook at `/_storybook/`. */
async function fetchScreen() {
  const { width, height, devicePixelRatio } = panel.value
  const query = new URLSearchParams({
    width: String(width),
    height: String(height),
    depth: String(depth.value),
    dpr: String(devicePixelRatio),
  })
  if (props.screenProps) query.set('props', JSON.stringify(props.screenProps))

  const response = await fetch(`/__trmnl__/${encodeURIComponent(props.screen)}.png?${query}`)
  const type = response.headers.get('content-type') || ''
  if (response.ok && type.startsWith('image/png')) return response.blob()
  if (type.includes('json')) {
    const { message, statusText } = await response.json()
    throw new Error(message || statusText || `HTTP ${response.status}`)
  }
  throw new Error(
    'screens are rendered by the Nuxt dev server. Run `pnpm dev` and open /_storybook/ on it.',
  )
}

function release() {
  if (src.value) URL.revokeObjectURL(src.value)
}

watch(
  () => [props.screen, props.device, depth.value, JSON.stringify(props.screenProps)],
  renderScreen,
  { immediate: true },
)
onBeforeUnmount(release)
</script>

<template>
  <figure class="trmnl">
    <div class="bezel" :style="{ width: `${displayWidth}px` }">
      <div
        class="panel"
        :class="{ paper }"
        :style="{ aspectRatio: `${panel.width} / ${panel.height}` }"
      >
        <img
          v-if="src"
          :src="src"
          :alt="`Screen on ${panel.label}`"
          :class="{ pixelated: displayWidth === panel.width }"
        />
        <p v-if="error" class="error">
          Could not render the screen: {{ error instanceof Error ? error.message : error }}
        </p>
      </div>
    </div>
    <figcaption>
      <span>
        {{ panel.label }} · {{ panel.width }}×{{ panel.height }} · {{ depth }}-bit ({{ 2 ** depth }}
        levels)
        <template v-if="info">
          · {{ info.bytes.toLocaleString('en') }} bytes · {{ info.ms }} ms</template
        >
      </span>
      <button type="button" @click="renderScreen">Re-render</button>
    </figcaption>
  </figure>
</template>

<style scoped>
.trmnl {
  margin: 0;
  font:
    13px/1.4 system-ui,
    sans-serif;
  color: #555;
}
.bezel {
  box-sizing: content-box;
  padding: 22px;
  border-radius: 18px;
  background: #1d1d1f;
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.25);
}
.panel {
  position: relative;
  overflow: hidden;
  background: #fff;
}
/* Real panels are light grey on dark grey, not white on black. */
.panel.paper {
  background: #dcdad2;
}
.panel.paper img {
  mix-blend-mode: multiply;
  opacity: 0.88;
}
img {
  display: block;
  width: 100%;
  height: 100%;
}
img.pixelated {
  image-rendering: pixelated;
}
.error {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 24px;
  background: #fff;
  color: #b00020;
  text-align: center;
}
figcaption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
}
button {
  font: inherit;
  padding: 4px 10px;
  border: 1px solid #bbb;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
}
</style>
