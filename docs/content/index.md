---
seo:
  title: Bring Your Own Server (BYOS) for your TRMNL
  description: Bring Your Own Server (BYOS) for your TRMNL e-ink screen with a Nuxt server, and write your screens in Vue.
---

::u-page-hero
#title
nuxt-trmnl

#description
Bring Your Own Server (BYOS) for your TRMNL e-ink screen with a Nuxt server, and write your screens in Vue.

#links
  :::u-button
  ---
  size: xl
  to: /getting-started/quick-setup
  trailing-icon: i-lucide-arrow-right
  ---
  Get started
  :::

  :::u-button
  ---
  color: neutral
  icon: i-simple-icons-github
  size: xl
  target: _blank
  to: https://github.com/huang-julien/nuxt-trmnl
  variant: outline
  ---
  GitHub
  :::
::

::u-page-section
#title
Features

#features
  :::u-page-feature
  ---
  icon: i-lucide-pencil
  to: /screens/create
  ---
  #title
  Write your own screens as Vue SFCs

  #description
  A screen is a Vue component in `screens/`. Its file name defines its name.
  :::

  :::u-page-feature
  ---
  icon: i-lucide-plug
  to: /dashboard/plugins
  ---
  #title
  Provide screens to the TRMNL dashboard as third-party plugins

  #description
  Keep trmnl.com and add your screens to it.
  :::

  :::u-page-feature
  ---
  icon: i-lucide-server
  to: /byos/endpoints
  ---
  #title
  Or Bring Your Own Server (BYOS) to your TRMNL

  #description
  Make your Nuxt server the only source of screens for your TRMNL.
  :::

  :::u-page-feature
  ---
  icon: i-lucide-eye
  to: /screens/preview
  ---
  #title
  Preview your screens in dev at `/__trmnl__/<screen>.png`

  #description
  This is the image a device would get.
  :::
::
