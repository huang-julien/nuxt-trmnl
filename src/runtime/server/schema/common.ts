import * as v from 'valibot'
import { MAX_TRMNL_SIDE } from '../../shared/size'

// Query values are strings: these check the format, then convert.
export const integer = v.pipe(v.string(), v.regex(/^\d+$/, 'must be a whole number'), v.toNumber())

export const positive = v.pipe(
  v.string(),
  v.regex(/^\d+(\.\d+)?$/, 'must be a number'),
  v.toNumber(),
  v.gtValue(0),
)

/** A width or height in pixels. */
export const side = v.pipe(integer, v.minValue(1), v.maxValue(MAX_TRMNL_SIDE))

export const props = v.custom<Record<string, unknown>>(
  (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
  'must be a JSON object',
)

export const json = (name: string) =>
  v.pipe(v.string(), v.parseJson(undefined, `${name} must be JSON`))

/** Signed and token-protected routes do not say why they refuse. */
export const notFound = () => ({ status: 404 })
