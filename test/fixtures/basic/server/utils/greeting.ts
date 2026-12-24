export function getGreeting() {
  return `AUTO_IMPORT_MARKER ${useRuntimeConfig().appSecret.length}`
}
