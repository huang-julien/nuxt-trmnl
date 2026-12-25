import { defineTrmnlSetupHandler } from '#trmnl/server'

export default defineTrmnlSetupHandler(
  // @ts-expect-error a callback has to answer
  () => {},
)
