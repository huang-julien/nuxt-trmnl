<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { devices, type DeviceName } from './devices'

const props = withDefaults(defineProps<{
  /** File name of the screen in `screens/`, without `.vue`. */
  screen: string
  /** Panel to imitate. */
  device?: DeviceName
  /** Bits per pixel. `device` uses the panel's own depth. */
  depth?: 'device' | 1 | 2 | 4
  /** Props passed to the screen component on the server. */
  screenProps?: Record<string, unknown>
  /** Largest on-screen width of the panel, in CSS pixels. Larger panels are scaled down. */
  maxWidth?: number
  /** Tint the image like an e-ink panel instead of showing pure black on pure white. */
  paper?: boolean
}>(), {
  device: 'og-2bit',
  depth: 'device',
  maxWidth: 800,
  paper: true,
})

// The preview route is on Storybook's own origin: `nuxt dev` serves Storybook itself, and
// `storybook dev` runs the Nuxt dev server alongside (framework option `server`, on by default).
// STORYBOOK_TRMNL_ORIGIN points the stories at another Nuxt server instead.
const origin = import.meta.env.STORYBOOK_TRMNL_ORIGIN || ''

const panel = computed(() => devices[props.device])
const depth = computed(() => props.depth === 'device' ? panel.value.depth : props.depth)
const displayWidth = computed(() => Math.min(props.maxWidth, panel.value.width))

// Bumped on every change so the browser never shows a stale render.
const revision = ref(0)
const state = ref<'loading' | 'ready' | 'error'>('loading')

const src = computed(() => {
  const query = new URLSearchParams({
    width: String(panel.value.width),
    height: String(panel.value.height),
    depth: String(depth.value),
    dpr: String(panel.value.devicePixelRatio),
    r: String(revision.value),
  })
  if (props.screenProps && Object.keys(props.screenProps).length) {
    query.set('props', JSON.stringify(props.screenProps))
  }
  return `${origin}/__trmnl__/${encodeURIComponent(props.screen)}.png?${query}`
})

watch(src, () => {
  state.value = 'loading'
})

function refresh() {
  revision.value++
}
</script>

<template>
  <figure class="trmnl">
    <div
      class="bezel"
      :style="{ width: `${displayWidth}px` }"
    >
      <div
        class="panel"
        :class="{ paper }"
        :style="{ aspectRatio: `${panel.width} / ${panel.height}` }"
      >
        <img
          :src="src"
          :alt="`${screen} on ${panel.label}`"
          :class="{ pixelated: displayWidth === panel.width }"
          @load="state = 'ready'"
          @error="state = 'error'"
        >
        <p
          v-if="state === 'error'"
          class="error"
        >
          Could not render “{{ screen }}”. Check the Storybook terminal: the Nuxt server answers the preview route.
        </p>
      </div>
    </div>
    <figcaption>
      <span>{{ panel.label }} · {{ panel.width }}×{{ panel.height }} · {{ depth }}-bit ({{ 2 ** depth }} levels)</span>
      <button
        type="button"
        @click="refresh"
      >
        Re-render
      </button>
    </figcaption>
  </figure>
</template>

<style scoped>
.trmnl { margin: 0; font: 13px/1.4 system-ui, sans-serif; color: #555; }
.bezel { box-sizing: content-box; padding: 22px; border-radius: 18px; background: #1d1d1f; box-shadow: 0 12px 32px rgb(0 0 0 / 0.25); }
.panel { position: relative; overflow: hidden; background: #fff; }
/* Real panels are light grey on dark grey, not white on black. */
.panel.paper { background: #dcdad2; }
.panel.paper img { mix-blend-mode: multiply; opacity: 0.88; }
img { display: block; width: 100%; height: 100%; }
img.pixelated { image-rendering: pixelated; }
.error { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; margin: 0; padding: 24px; background: #fff; color: #b00020; text-align: center; }
figcaption { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; }
button { font: inherit; padding: 4px 10px; border: 1px solid #bbb; border-radius: 6px; background: #fff; cursor: pointer; }
</style>
