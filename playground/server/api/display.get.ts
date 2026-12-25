import { defineTrmnlDisplayHandler, nextTrmnlPlaylistScreen } from '#trmnl/server'

// The device goes through these, one per poll. The cloud slot is skipped until
// NUXT_TRMNL_CLOUD_API_KEY holds the API key of the device on trmnl.com (Devices > Edit > Developer perks).
// `dashboard` is a screen that shows other screens, with `<TrmnlScreen>`
export default defineTrmnlDisplayHandler((_event, device) =>
  nextTrmnlPlaylistScreen(device, ['weather', 'dashboard', { cloud: true }], {
    // remembers where each device is in the list: without it the item comes from the clock
    storage: useStorage('trmnl'),
  }),
)
