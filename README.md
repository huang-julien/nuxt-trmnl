# nuxt-trmnl

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![License][license-src]][license-href]
[![Nuxt][nuxt-src]][nuxt-href]

Bring Your Own Server (BYOS) for your TRMNL e-ink screen with a Nuxt server, and write your screens in Vue.

- [✨ &nbsp;Release Notes](/CHANGELOG.md)

## Features

- Write your own screens as Vue SFCs
- Provide screens to the TRMNL dashboard as third-party plugins
- Or Bring Your Own Server (BYOS) to your TRMNL
- Preview your screens in dev at `/__trmnl__/<screen>.png`

## Requirements

- Nuxt 4: set `experimental.viteEnvironmentApi: true` in your `nuxt.config`. The module throws at startup without it.
- Nuxt 5: nothing to set, the Vite Environment API is always on.
- In production: set `NUXT_APP_SECRET`, 32 characters or more. Image URLs, and the device keys the module derives, are signed with it.

## Quick Setup

This walkthrough takes you from an empty Nuxt app to a screen on your TRMNL.

### 1. Install the module

```bash
npx nuxt module add nuxt-trmnl
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-trmnl'],
  // Nuxt 4 only: remove this line on Nuxt 5
  experimental: { viteEnvironmentApi: true },
})
```

### 2. Write your first screen

A screen is a Vue component in `screens/`. Its file name defines its name.

```html
<!-- screens/hello.vue -->
<template>
  <div class="hello">Hello TRMNL</div>
</template>

<style scoped>
.hello {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  font-size: 80px;
}
</style>
```

### 3. Preview it

Start your app in dev mode and open `/__trmnl__/hello.png`. This is the image a device would get.

```bash
npx nuxt dev --host
```

`--host` makes your server reachable from your network. Your TRMNL needs it in the next step.

### 4. Let your TRMNL register

Your TRMNL calls `/api/setup` to register. You can accept it by its MAC address, which is printed on the device:

```ts
// server/api/setup.get.ts
export default defineTrmnlSetupHandler((event, device) => device.id === 'AA:BB:CC:DD:EE:FF')
```

### 5. Send it your screen

Once registered, your TRMNL calls `/api/display` to get its next image:

```ts
// server/api/display.get.ts
export default defineTrmnlDisplayHandler(() => 'hello')
```

Now point your TRMNL at your server's URL when you set up its Wi-Fi. It registers, and shows your screen.

### What's next

- [Create your own screens](#create-your-own-screens): props, server data, several screens on one display
- [Provide screens for the TRMNL dashboard as third-party plugins](#provide-screens-for-the-trmnl-dashboard-as-third-party-plugins): keep trmnl.com and add your screens to it
- [Bring Your Own Server (BYOS) to your TRMNL](#bring-your-own-server-byos-to-your-trmnl): who can register, playlists, screens of trmnl.com
- [How it works](#how-it-works)

## Create your own screens

A screen is a Vue component in `screens/`. Its file name defines its name.

```html
<!-- screens/weather.vue -->
<script setup lang="ts">
defineProps<{ city?: string }>()
// `getWeather` is exported from `server/utils/weather.ts`
const weather = await getWeather()
</script>

<template>
  <div class="weather">{{ weather.temp }}°</div>
</template>

<style scoped>
.weather {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  font-size: 120px;
}
</style>
```

### Preview

You can preview your screens in dev mode:

- `/__trmnl__/weather.png` sends the image a device would get
- `/__trmnl__/weather.html` sends the HTML it is drawn from

Both take `width`, `height`, `depth` (1, 2 or 4), `dpr` and `props` (a JSON object) in the query:

```
/__trmnl__/weather.png?width=800&height=480&depth=2&props={"city":"Paris"}
```

These routes do not exist in production.

A Storybook story can show a screen with an image on that URL: `@nuxtjs/storybook` serves Storybook from the same dev server, at `/_storybook/`.

### What a screen can use

A screen is rendered on the server only. Next to the app's auto-imports (composables, components), it also gets the server's:

- everything exported from `server/utils/`
- the Nitro and h3 utilities (`useStorage`, `defineCachedFunction`…), when `experimental.nitroAutoImports` is on. It is on by default in Nuxt 4 and off in Nuxt 5.

A screen calls the same functions as your server routes, so state kept in a `server/utils` module is shared with them.

When the app and the server both auto-import a name, such as `useRuntimeConfig`, a screen gets the app's one.

For its styles, a screen can use `<style>` blocks (`scoped` and `module` included), the stylesheets it imports, and those of Nuxt's `css` option. The `css` option applies to every screen, the rest only to the screens that render the component it belongs to.

`screens/` is type-checked with the app. The server's auto-imports are declared for that whole TypeScript project, but at runtime they only exist in screens.

### Screens inside a screen

A mashup shows several screens on one display. To make one, write a screen that shows other screens.

`<TrmnlScreen>` renders a screen in a box of a given size, and you lay the boxes out with your own CSS:

```html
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

`view` is named after the views of the TRMNL framework. It sizes the box from the area of the parent screen:

- `half-vertical` is half as wide
- `half-horizontal` is half as high
- `quadrant` is both

For anything else, such as a layout with gaps, pass `width` and `height` in CSS pixels.

A screen can adapt to the area it is rendered in. You can read it with `useTrmnlView()`:

```html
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

## Provide screens for the TRMNL dashboard as third-party plugins

If your device gets its screens from the trmnl.com dashboard, your Nuxt server can provide some of them, through the Alias or Redirect TRMNL plugin. The module gives you a handler for each.

Both handlers only answer requests carrying `?token=<dashboardToken>`. Set the token with `NUXT_TRMNL_DASHBOARD_TOKEN` (or `trmnl.dashboardToken`): they refuse every request while it is empty.

The callback returns the screen to show, or `false` to refuse the request.

### Alias TRMNL plugin

The Alias TRMNL plugin shows the image found at a URL. Give it `https://<your server>/trmnl/weather?token=<dashboardToken>`:

```ts
// server/routes/trmnl/weather.ts
export default defineTrmnlAliasHandler(() => ({ screen: 'weather', props: { city: 'Paris' } }))
```

### Redirect TRMNL plugin

The Redirect TRMNL plugin polls a URL, which answers with the image to show and when to come back. Give it `https://<your server>/trmnl/redirect?token=<dashboardToken>`:

```ts
// server/routes/trmnl/redirect.ts
export default defineTrmnlRedirectHandler(() => ({ screen: 'weather', refreshRate: 600 }))
```

The image URL it answers with is signed and expires after a day.

### Image options

The callback of both handlers can also return:

- `width` and `height`: 800x480 by default
- `depth`: 1 by default, the one every TRMNL firmware decodes
- `devicePixelRatio`: 1 by default

## Bring Your Own Server (BYOS) to your TRMNL

With this module, you can also make your Nuxt server the only source of screens for your TRMNL.

The default TRMNL firmware needs 3 endpoints on the server it talks to:

- `GET /api/setup`: called once, when the device registers, to get its key
- `GET /api/display`: called each time the device wakes up, to get its next image and when to come back
- `POST /api/log`: called only when the device has errors to report

These paths are fixed, but they do not have to be at the root of your server. The firmware adds them to the server URL you give it: with `https://example.com/trmnl`, it calls `https://example.com/trmnl/api/setup`.

This is why the module registers no endpoint for the TRMNL firmware. You write the 3 endpoints where you need them, with the handlers the module gives you. They read the device from the request, give it its key or check it, render the screen and sign the image URL.

The steps below put them at the root of your server. For `https://example.com/trmnl`, the files would be in `server/routes/trmnl/api/` instead of `server/api/`.

### 1. Register your device

A device first calls `/api/setup` to register and get its key. A device cannot register without `server/api/setup.get.ts`.

```ts
// server/api/setup.get.ts: a device registers
export default defineTrmnlSetupHandler((event, device) => {
  // return true to accept the device, or a string to accept it and show that text on its setup screen
  return device.id === 'AA:BB:CC:DD:EE:FF'
})
```

The setup callback is required, and a device is refused unless it returns `true`, a string or an object with [a key of your own](#custom-device-keys).

#### Who can register

The setup endpoint is the only thing between the internet and your screens: a device that is accepted gets a key, and that key gets every screen your display handler returns for it.

The firmware only sends its MAC address when it registers. A MAC address is not a secret: it is printed on the device and visible to anyone near your Wi-Fi. So a list of allowed MAC addresses keeps strangers' devices out, but whoever knows one of your addresses can ask for its key, as many times as they like.

If your server can be reached from the internet, only accept devices while you are setting one up, and refuse again afterwards. The key a device already has keeps working:

```ts
// server/utils/devices.ts: your devices, for both handlers. `device.id` is in upper case.
export const devices = ['AA:BB:CC:DD:EE:FF']
```

```ts
// server/api/setup.get.ts
export default defineTrmnlSetupHandler(
  (event, device) => process.env.TRMNL_SETUP_OPEN === 'true' && devices.includes(device.id),
)
```

### 2. Choose the screen to show

A registered device then calls `/api/display` each time it needs its next image.

```ts
// server/api/display.get.ts: a registered device asks for its next image
export default defineTrmnlDisplayHandler((event, device) => {
  // a screen name, or { screen, props, refreshRate, depth, devicePixelRatio }
  return { screen: 'weather', props: { city: 'Paris' }, refreshRate: 600 }
})
```

The display callback picks the screen: there is no default one. Return `false` to tell the device it is not registered.

When the screen throws while it renders, the error is logged and the device shows an [error screen](#when-a-screen-throws) until the screen renders again.

Check the device in the display handler as well, since a key the module derives is never taken back:

```ts
// server/api/display.get.ts
export default defineTrmnlDisplayHandler((event, device) => devices.includes(device.id) && 'weather')
```

### 3. Read the logs of your device

A registered device sends its logs to `/api/log`. This endpoint and its callback are optional.

```ts
// server/api/log.post.ts: a registered device sends its logs
export default defineTrmnlLogHandler((event, device, logs) => {
  console.log(device.id, logs)
})
```

The callback does not run for a request without the key of the device.

### 4. Point your device at your server

Point the device at your server's URL when you set up its Wi-Fi. It registers, then asks for its first screen.

- Do not end the URL with a slash: the firmware does not remove it, and would call `//api/setup`.
- When you change the server URL of a device, it forgets its key and registers again.

### Custom device keys

By default, the module derives the key of a device from its MAC address and `NUXT_APP_SECRET`. That key never changes: you cannot take it back from one device, or give that device another one.

To do so, give each device a key of your own. Return it from the setup callback, and check it in the display and log handlers with `verifyKey`:

```ts
// server/utils/device-keys.ts: the key of each device, by MAC address
const storage = () => useStorage<{ apiKey: string }>('trmnl-keys')

// `false` refuses a device that already has a key
export async function pairDevice(id: string) {
  if (await storage().hasItem(id)) return false
  const answer = { apiKey: createTrmnlApiKey() }
  await storage().setItem(id, answer)
  return answer
}

export async function checkDeviceKey(id: string, key: string) {
  const stored = await storage().getItem(id)
  return isSameTrmnlApiKey(key, stored?.apiKey ?? '')
}

// its key is refused from now on
export const revokeDevice = (id: string) => storage().removeItem(id)
```

```ts
// server/api/setup.get.ts
export default defineTrmnlSetupHandler(async (event, device) => {
  if (process.env.TRMNL_SETUP_OPEN !== 'true' || !devices.includes(device.id)) return false
  return pairDevice(device.id)
})
```

```ts
// server/api/display.get.ts
export default defineTrmnlDisplayHandler(() => 'weather', {
  verifyKey: (event, device, key) => checkDeviceKey(device.id, key),
})
```

```ts
// server/api/log.post.ts
export default defineTrmnlLogHandler((event, device, logs) => console.log(device.id, logs), {
  verifyKey: (event, device, key) => checkDeviceKey(device.id, key),
})
```

- Set `verifyKey` on both handlers: one without it still accepts the derived key, and refuses yours.
- Mount `trmnl-keys` on a persistent storage. Nitro keeps it in memory otherwise, and every device loses its key when the server restarts.
- Store the key in an object, as here: the storage parses the values it reads, and a key made only of digits would come back as a number.
- A device pairs once: `pairDevice()` refuses it while it has a stored key, so nobody can replace that key with the MAC address alone. To give a device another key, or when it forgot its own, call `revokeDevice()`, then let it register again.
- To revoke a device for good, take its MAC address off the `devices` list as well. Otherwise it can pair again while setup is open, so [close it](#who-can-register) after pairing.

#### Devices paired before

A device that registered before you switched to custom keys still sends its derived key. To keep accepting it, fall back to `deriveTrmnlApiKey()` when it has no stored key:

```ts
// server/api/display.get.ts, and the same `verifyKey` in server/api/log.post.ts
export default defineTrmnlDisplayHandler(() => 'weather', {
  verifyKey: async (event, device, key) => {
    const stored = await useStorage<{ apiKey: string }>('trmnl-keys').getItem(device.id)
    return isSameTrmnlApiKey(key, stored?.apiKey ?? (await deriveTrmnlApiKey(device.id)))
  },
})
```

Such a device cannot be revoked until it is paired again. `revokeDevice()` also makes its derived key work again, so remove the fallback once every device has a key of its own.

#### Types and helpers

The setup callback returns a `TrmnlSetupAnswer`:

```ts
export interface TrmnlSetupAnswer {
  /**
   * Key the device is given, in place of the one the module derives.
   *
   * @remarks An empty string refuses the device.
   */
  apiKey: string
  /** Text shown on the setup screen of the device. */
  message?: string
}
```

The second argument of `defineTrmnlDisplayHandler()` and `defineTrmnlLogHandler()` is a `TrmnlDeviceKeyOptions`:

```ts
/**
 * @return {boolean | Promise<boolean>} Whether the key is valid.
 */
export type TrmnlVerifyKeyCallback = (
  event: RequestEvent,
  device: TrmnlDevice,
  key: string,
) => boolean | Promise<boolean>

export interface TrmnlDeviceKeyOptions {
  /** Checks the key a device sends, in place of the key the module derives. */
  verifyKey?: TrmnlVerifyKeyCallback
}
```

Only `true` accepts the device. When `verifyKey` throws, the error is logged and the device is refused. It is not called when the device sends no key.

Three helpers are auto-imported on the server:

- `createTrmnlApiKey()` makes a random key of 32 hexadecimal characters
- `deriveTrmnlApiKey(id)` gives the key the module derives for a device
- `isSameTrmnlApiKey(a, b)` compares two keys in constant time. It is `false` when one is empty.

### The `device` object

`device` holds what the firmware sends: `id` (its MAC address), `width`, `height`, `model`, `firmwareVersion`, `batteryVoltage`, `rssi` and `headers`. It also has a `friendlyId`, the short id of the device, made by the module.

### Managing multiple screens

If you need a playlist of screens, like in the trmnl.com dashboard, you can use the provided `nextTrmnlPlaylistScreen()` utility:

```ts
// server/api/display.get.ts
export default defineTrmnlDisplayHandler((event, device) =>
  nextTrmnlPlaylistScreen(
    device,
    ['weather', { screen: 'agenda', props: { days: 2 }, refreshRate: 300 }, { cloud: true }],
    { storage: useStorage('trmnl') },
  ),
)
```

### Screens of trmnl.com on your own server

In a playlist, `{ cloud: true }` is the next screen of the playlist your device has on trmnl.com.

It is read with the API key your device has on trmnl.com. Set it with `NUXT_TRMNL_CLOUD_API_KEY` (or `trmnl.cloudApiKey`): the item is skipped while it is empty.

- `{ cloud: '<api key>' }` reads the playlist of another device
- `{ cloud: true, baseUrl: 'https://…' }` reads it from another TRMNL server

You can also call `fetchTrmnlCloudScreen(apiKey, { advance, baseUrl })` in a display handler of your own, and return its result as `image`:

```ts
export default defineTrmnlDisplayHandler(async () => {
  const cloud = await fetchTrmnlCloudScreen(useRuntimeConfig().trmnl.cloudApiKey, { advance: true })
  return cloud ? { image: cloud, refreshRate: cloud.refreshRate } : 'weather'
})
```

## How it works

1. **Compile.** Screens are compiled in their own Vite environment, next to the client and server builds of your app. They end up in the server bundle only: a screen is never a page, and nothing of it is sent to a browser.
2. **Render.** For each request, Vue's server renderer turns the screen into HTML. It runs inside a small Nuxt app, so composables and components work as they do in your app.
3. **Draw.** [Takumi](https://takumi.kane.tw/docs/) draws that HTML and its CSS to pixels. There is no headless browser: a screen can only use the CSS Takumi supports, and no JavaScript runs in the page.
4. **Dither.** The pixels are converted to grays and dithered (Floyd-Steinberg) down to what the panel shows: 2, 4 or 16 levels for a `depth` of 1, 2 or 4. The result is a PNG of that bit depth.
5. **Serve.** The display and Redirect handlers answer with a signed, expiring URL on the module's image route (`/api/trmnl/image` by default). The URL says which screen to draw and with which props, so any instance of your server can answer it. It is signed, so nobody can use it to ask for another screen. The file name is a hash of the image: a device does not download or refresh an image it already shows.

Two things to keep in mind:

- **Pass what differs between devices as props.** An image is drawn again from its URL when your server no longer has it in memory, and that request is not the device's `/api/display` call. A screen that reads the device from the request would draw something else then.
- **Keep props small.** They travel in the image URL, which the firmware limits to about 1000 characters. Pass ids, and let the screen fetch its data.
- **Refuse a device in the display handler too.** By default, device keys are derived from the MAC address and `NUXT_APP_SECRET`, and nothing is stored. Refusing a device in the setup handler does not take back a key it already has. To revoke a key, use [custom device keys](#custom-device-keys).

If you need the image in a route of your own, `renderTrmnlScreen()` does steps 2 to 4:

```ts
// server/routes/weather.png.ts
export default defineEventHandler(async (event) => {
  const image = await renderTrmnlScreen('weather', { event, width: 800, height: 480, depth: 2 })
  if (!image) throw createError({ statusCode: 404 })
  return new Response(image.data, { headers: { 'content-type': image.contentType } })
})
```

### When a screen throws

When a screen render throws, you can provide your own error screen by adding a `error.vue` to your screens directory to draw your own error screen. It gets the name of the screen that failed and its error as props:

```vue
<!-- screens/error.vue -->
<script setup lang="ts">
defineProps<{ screen?: string; error?: { message: string; statusCode?: number } }>()
</script>

<template>
  <div>{{ screen }} is broken: {{ error?.message }}</div>
</template>
```

With `errorScreen: false`, or when the error screen throws too, the device keeps the image it shows and asks again after the refresh rate and the Alias, Redirect and image routes answer a 500 with the error message.

`renderTrmnlScreen()` and the dev preview never draw the error screen: they reject, or answer a 500, with the error message. In dev, `/__trmnl__/error.png` previews the error screen itself.

## Options

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  trmnl: {
    dir: 'screens',
  },
})
```

| Option           | Default              | Environment variable         | Description                                                                       |
| ---------------- | -------------------- | ---------------------------- | --------------------------------------------------------------------------------- |
| `dir`            | `'screens'`          |                              | Directory scanned for screens, relative to the project root.                      |
| `refreshRate`    | `900`                |                              | Seconds a device sleeps between two calls, unless a handler says otherwise.       |
| `dashboardToken` |                      | `NUXT_TRMNL_DASHBOARD_TOKEN` | Secret the TRMNL dashboard sends to the Alias and Redirect handlers.              |
| `cloudApiKey`    |                      | `NUXT_TRMNL_CLOUD_API_KEY`   | API key of the device on trmnl.com whose playlist `{ cloud: true }` shows.        |
| `imagePath`      | `'/api/trmnl/image'` |                              | Path of the signed image route, relative to `app.baseURL`. `false` removes it: the display and Redirect handlers cannot answer with a screen. |
| `errorScreen`    | `true`               |                              | Send a device an error screen in place of a screen that throws. `false` leaves the device on the image it has. |

## Contribution

<details>
  <summary>Local development</summary>
  
  ```bash
  # Install dependencies
  pnpm install
  
  # Generate type stubs
  pnpm dev:prepare
  
  # Develop with the playground, and its Storybook at /_storybook/
  pnpm dev
  
  # Build the playground
  pnpm dev:build
  
  # Run oxlint and oxfmt
  pnpm lint
  pnpm fmt
  
  # Run Vitest and the type check
  pnpm test
  pnpm test:watch
  pnpm test:types
  
  # Release new version
  pnpm release
  ```

</details>


<!-- Badges -->
[npm-version-src]: https://img.shields.io/npm/v/nuxt-trmnl/latest.svg?style=flat&colorA=020420&colorB=00DC82
[npm-version-href]: https://npmjs.com/package/nuxt-trmnl

[npm-downloads-src]: https://img.shields.io/npm/dm/nuxt-trmnl.svg?style=flat&colorA=020420&colorB=00DC82
[npm-downloads-href]: https://npm.chart.dev/nuxt-trmnl

[license-src]: https://img.shields.io/npm/l/nuxt-trmnl.svg?style=flat&colorA=020420&colorB=00DC82
[license-href]: https://npmjs.com/package/nuxt-trmnl

[nuxt-src]: https://img.shields.io/badge/Nuxt-020420?logo=nuxt
[nuxt-href]: https://nuxt.com
