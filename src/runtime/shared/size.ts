/** The largest TRMNL panel, the X, is 1872x1404. */
export const MAX_TRMNL_SIDE = 2048

/** A width or height the module accepts: a whole number of pixels from 1 to `MAX_TRMNL_SIDE`. */
export const isTrmnlSide = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_TRMNL_SIDE
