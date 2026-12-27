/** What the error screen is told about the error of the screen that failed, as its `error` prop. */
export interface TrmnlScreenError {
  /** Message of the error, cut to what fits in an image URL. */
  message: string
  /** HTTP status of the error, when it has one. */
  statusCode?: number
}

/** Name of the error screen: `screens/error.vue`, or the module's own. */
export const TRMNL_ERROR_SCREEN = 'error'
