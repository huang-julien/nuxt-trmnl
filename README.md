# nuxt-trmnl

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![License][license-src]][license-href]
[![Nuxt][nuxt-src]][nuxt-href]

Bring Your Own Server (BYOS) for your TRMNL e-ink screen with a Nuxt server, and write your screens in Vue.

- [📖 &nbsp;Documentation](https://huang-julien.github.io/nuxt-trmnl/)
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

Read the [documentation](https://huang-julien.github.io/nuxt-trmnl/getting-started/quick-setup) for the next steps.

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
  
  # Develop the documentation, in `docs/`
  pnpm --dir docs install
  pnpm docs:dev
  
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
