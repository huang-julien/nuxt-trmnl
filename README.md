<!--
Get your module up and running quickly.

Find and replace all on all files (CMD+SHIFT+F):
- Name: My Module
- Package name: my-module
- Description: My new Nuxt module
-->

# nuxt-trmnl

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![License][license-src]][license-href]
[![Nuxt][nuxt-src]][nuxt-href]

Bring Your Own Server (BYOS) for your TRMNL e-ink screen with Nuxt server and write your screens in Vue JS

- [✨ &nbsp;Release Notes](/CHANGELOG.md)
<!-- - [🏀 Online playground](https://stackblitz.com/github/your-org/my-module?file=playground%2Fapp.vue) -->
<!-- - [📖 &nbsp;Documentation](https://example.com) -->

## Features

<!-- Highlight some of the features your module provide here -->
- ⛰ &nbsp;Foo
- 🚠 &nbsp;Bar
- 🌲 &nbsp;Baz

## Quick Setup

Install the module to your Nuxt application with one command:

```bash
npx nuxt module add my-module
```

That's it! You can now use My Module in your Nuxt app ✨


## Screens

A screen is a Vue component in `screens/`. It is rendered on the server only, so next to the app's auto-imports (composables, components) it also gets the server's:

- everything exported from `server/utils/`
- the Nitro and h3 utilities (`useStorage`, `defineCachedFunction`…), when
  `experimental.nitroAutoImports` is on. It is on by default in Nuxt 4 and off in Nuxt 5.

```vue
<!-- screens/weather.vue -->
<script setup lang="ts">
// `getWeather` is exported from `server/utils/weather.ts`
const weather = await getWeather()
</script>

<template>
  <div>{{ weather.temp }}°</div>
</template>
```

A screen calls the very functions your server routes call: state kept in a `server/utils` module is shared with them. When the app and the server both auto-import a name, such as `useRuntimeConfig`, a screen gets the app's.

`screens/` is type-checked with the app. The server's auto-imports are declared for that whole TypeScript project, although they only exist in screens at runtime.

## Screens inside a screen

A mashup, several screens on one display, is a screen that shows other screens. `<TrmnlScreen>` renders one in a box of a given size, and you lay the boxes out with your own CSS:

```vue
<!-- screens/dashboard.vue: a half on the left, two quadrants on the right -->
<template>
  <div class="dashboard">
    <TrmnlScreen name="pihole" view="half-vertical" />
    <div class="column">
      <TrmnlScreen name="weather" view="quadrant" />
      <TrmnlScreen name="agenda" view="quadrant" :props="{ days: 2 }" />
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  display: flex;
  width: 100%;
  height: 100%;
}
.column {
  display: flex;
  flex-direction: column;
}
</style>
```

`view` is named after the views of the TRMNL framework and sizes the box from the area of the parent screen: `half-vertical` is half as wide, `half-horizontal` half as high, `quadrant` both. Pass `width` and `height`, in CSS pixels, for anything else, such as a layout with gaps.

A screen reads the area it is rendered in with `useTrmnlView()`, to adapt to it:

```vue
<script setup lang="ts">
// view: 'full' on its own, or 'half-vertical', 'half-horizontal', 'quadrant'
const { view, width, height } = useTrmnlView()
</script>

<template>
  <div class="weather" :class="view">
    <Forecast v-if="view === 'full'" />
  </div>
</template>
```

Playlist items take props, so a layout decided at runtime is one generic screen of yours:

```vue
<!-- screens/mashup.vue, shown with { screen: 'mashup', props: { screens: ['pihole', 'weather'] } } -->
<script setup lang="ts">
defineProps<{ screens: string[] }>()
</script>

<template>
  <div style="display: flex; width: 100%; height: 100%">
    <TrmnlScreen v-for="name in screens" :key="name" :name="name" view="half-vertical" />
  </div>
</template>
```

## Device endpoints

The module registers no endpoint for the TRMNL firmware. 
You write the three it calls, with the handlers the module gives you: they read the device from the request, check its key, render the screen and sign the image URL.

```ts
// server/api/setup.get.ts: a device registers
export default defineTrmnlSetupHandler((event, device) => {
  // return false to refuse the device, or a string to show on its setup screen
  return device.id === 'AA:BB:CC:DD:EE:FF'
})
```

```ts
// server/api/display.get.ts: a registered device asks for its next image
export default defineTrmnlDisplayHandler((event, device) => {
  // a screen name, or { screen, props, refreshRate, depth, devicePixelRatio }
  return { screen: 'weather', props: { city: 'Paris' }, refreshRate: 600 }
})
```

```ts
// server/api/log.post.ts: a registered device sends its logs
export default defineTrmnlLogHandler((event, device, logs) => {
  console.log(device.id, logs)
})
```

The setup and log callbacks are optional: without one, the setup handler accepts every device.
The display callback picks the screen, there is no default one. A device cannot register without `server/api/setup.get.ts`.

### Several screens

`nextTrmnlPlaylistScreen()` picks an item of a list for a device. It keeps no state of its own: the item comes from the clock, each one staying for its `refreshRate`. Give it a `storage` (`useStorage()`, or any object with `getItem` and `setItem`) to go through the list one item per call and per device, across restarts and instances. `{ cloud: true }` is the next screen of the device's playlist on trmnl.com, read with `NUXT_TRMNL_CLOUD_API_KEY`.

```ts
// server/api/display.get.ts
export default defineTrmnlDisplayHandler((event, device) =>
  nextTrmnlPlaylistScreen(
    device,
    ['weather', { screen: 'agenda', refreshRate: 300 }, { cloud: true }],
    { storage: useStorage('trmnl') },
  ),
)
```

## Contribution

<details>
  <summary>Local development</summary>
  
  ```bash
  # Install dependencies
  npm install
  
  # Generate type stubs
  npm run dev:prepare
  
  # Develop with the playground
  npm run dev
  
  # Build the playground
  npm run dev:build
  
  # Run oxlint
  npm run lint
  
  # Run Vitest
  npm run test
  npm run test:watch
  
  # Release new version
  npm run release
  ```

</details>


<!-- Badges -->
[npm-version-src]: https://img.shields.io/npm/v/my-module/latest.svg?style=flat&colorA=020420&colorB=00DC82
[npm-version-href]: https://npmjs.com/package/my-module

[npm-downloads-src]: https://img.shields.io/npm/dm/my-module.svg?style=flat&colorA=020420&colorB=00DC82
[npm-downloads-href]: https://npm.chart.dev/my-module

[license-src]: https://img.shields.io/npm/l/my-module.svg?style=flat&colorA=020420&colorB=00DC82
[license-href]: https://npmjs.com/package/my-module

[nuxt-src]: https://img.shields.io/badge/Nuxt-020420?logo=nuxt
[nuxt-href]: https://nuxt.com
