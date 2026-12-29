# Changelog


## v0.1.3

[compare changes](https://github.com/huang-julien/nuxt-trmnl/compare/v0.1.2...v0.1.3)

### 🚀 Enhancements

- Support screens in nuxt layers ([#4](https://github.com/huang-julien/nuxt-trmnl/pull/4))

### ❤️ Contributors

- Julien Huang ([@huang-julien](https://github.com/huang-julien))

## v0.1.2

[compare changes](https://github.com/huang-julien/nuxt-trmnl/compare/v0.1.1...v0.1.2)

### 🩹 Fixes

- Handle public assets for nitro 3 ([0a39dfd](https://github.com/huang-julien/nuxt-trmnl/commit/0a39dfd))

### 📖 Documentation

- Add GH pages docs ([#3](https://github.com/huang-julien/nuxt-trmnl/pull/3))

### ❤️ Contributors

- Julien Huang ([@huang-julien](https://github.com/huang-julien))

## v0.1.1

[compare changes](https://github.com/huang-julien/nuxt-trmnl/compare/v0.1.0...v0.1.1)

### 🚀 Enhancements

- Support custom device key ([a871c9a](https://github.com/huang-julien/nuxt-trmnl/commit/a871c9a))

### 🩹 Fixes

- Support public assets ([938ecc1](https://github.com/huang-julien/nuxt-trmnl/commit/938ecc1))

### ❤️ Contributors

- Julien Huang ([@huang-julien](https://github.com/huang-julien))

## v0.1.0


### 🚀 Enhancements

- Add storybook with SSR ([0cc94f8](https://github.com/huang-julien/nuxt-trmnl/commit/0cc94f8))
- Add render ([6d5c1c9](https://github.com/huang-julien/nuxt-trmnl/commit/6d5c1c9))
- Add setup endpoints and auto route theses handlers ([77c5ddb](https://github.com/huang-julien/nuxt-trmnl/commit/77c5ddb))
- Provide playlist to configure display ([d711c2f](https://github.com/huang-julien/nuxt-trmnl/commit/d711c2f))
- Add cloudApiKey uin the module options ([8a14388](https://github.com/huang-julien/nuxt-trmnl/commit/8a14388))
- Add error screen ([fe00eb1](https://github.com/huang-julien/nuxt-trmnl/commit/fe00eb1))
- Add import.meta.trmnl ([6fe9597](https://github.com/huang-julien/nuxt-trmnl/commit/6fe9597))
- Provide export paths ([771c06d](https://github.com/huang-julien/nuxt-trmnl/commit/771c06d))

### 🩹 Fixes

- Make img endpoint configurable ([7ddbecf](https://github.com/huang-julien/nuxt-trmnl/commit/7ddbecf))
- ⚠️  Refuse devices unless the setup callback accepts them ([92e1d87](https://github.com/huang-julien/nuxt-trmnl/commit/92e1d87))
- Limit the size of image that can be generated ([96a5dc0](https://github.com/huang-julien/nuxt-trmnl/commit/96a5dc0))
- Validate MAC header ([f4d33c2](https://github.com/huang-julien/nuxt-trmnl/commit/f4d33c2))
- Sign the image name with its url ([6aeeb46](https://github.com/huang-julien/nuxt-trmnl/commit/6aeeb46))
- Never match an empty or non-string secret ([c8228f9](https://github.com/huang-julien/nuxt-trmnl/commit/c8228f9))
- Refuse a device when the setup callback returns an empty string ([b39d8c2](https://github.com/huang-julien/nuxt-trmnl/commit/b39d8c2))
- Lower the image size limit and draw two images at most at once ([a439a80](https://github.com/huang-julien/nuxt-trmnl/commit/a439a80))
- Download a screen's images before taking a turn to draw ([a6babfd](https://github.com/huang-julien/nuxt-trmnl/commit/a6babfd))
- Limit how many screens download at once and give downloads one deadline ([a1d8f48](https://github.com/huang-julien/nuxt-trmnl/commit/a1d8f48))
- Collect CSS modules, imported CSS and global css in screens ([4dc0960](https://github.com/huang-julien/nuxt-trmnl/commit/4dc0960))
- Handle baseURL ([bd26d1a](https://github.com/huang-julien/nuxt-trmnl/commit/bd26d1a))

### 💅 Refactors

- Remove mashup and provide Trnl screen ([70cc6cf](https://github.com/huang-julien/nuxt-trmnl/commit/70cc6cf))
- Remove auto setup ([2cfb2e2](https://github.com/huang-julien/nuxt-trmnl/commit/2cfb2e2))
- Remove refreshRate from TrmnlPlaylistCloud ([c5e61fe](https://github.com/huang-julien/nuxt-trmnl/commit/c5e61fe))
- Make TrmnlImageResponse a class ([f63314c](https://github.com/huang-julien/nuxt-trmnl/commit/f63314c))
- Move files ([2e7921c](https://github.com/huang-julien/nuxt-trmnl/commit/2e7921c))

### 📖 Documentation

- Share the device list between the setup and display examples ([be6331c](https://github.com/huang-julien/nuxt-trmnl/commit/be6331c))
- **README:** Add setup wlakthrough ([a96f3a9](https://github.com/huang-julien/nuxt-trmnl/commit/a96f3a9))

### 🏡 Chore

- Move to oxc ([76c1e02](https://github.com/huang-julien/nuxt-trmnl/commit/76c1e02))
- Remove eslint config ([72db1df](https://github.com/huang-julien/nuxt-trmnl/commit/72db1df))
- Update README ([5a8203a](https://github.com/huang-julien/nuxt-trmnl/commit/5a8203a))
- Remove vscode setting ([ddeced7](https://github.com/huang-julien/nuxt-trmnl/commit/ddeced7))
- Format ([cce4e62](https://github.com/huang-julien/nuxt-trmnl/commit/cce4e62))
- Mark 0.0.0 ([e3e51c9](https://github.com/huang-julien/nuxt-trmnl/commit/e3e51c9))

### ✅ Tests

- Enable pages ([31bf2a7](https://github.com/huang-julien/nuxt-trmnl/commit/31bf2a7))
- Patch nuxt until released ([9fd053a](https://github.com/huang-julien/nuxt-trmnl/commit/9fd053a))

### 🤖 CI

- Add pkg.pr ([56c9c8c](https://github.com/huang-julien/nuxt-trmnl/commit/56c9c8c))
- Use pnpm action setup ([37a500b](https://github.com/huang-julien/nuxt-trmnl/commit/37a500b))

#### ⚠️ Breaking Changes

- ⚠️  Refuse devices unless the setup callback accepts them ([92e1d87](https://github.com/huang-julien/nuxt-trmnl/commit/92e1d87))

### ❤️ Contributors

- Julien Huang ([@huang-julien](https://github.com/huang-julien))

