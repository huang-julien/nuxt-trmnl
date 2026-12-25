import * as v from 'valibot'
import { props } from './common'

/**
 * The image of a screen, as `signTrmnlScreenImage` writes it. The signature covers the file name and the query as it was
 * sent, so the values stay strings here and no other parameter is accepted.
 */
export const trmnlScreenImageQuerySchema = v.strictObject({
  s: v.pipe(v.string(), v.nonEmpty()),
  w: v.pipe(v.string(), v.digits()),
  h: v.pipe(v.string(), v.digits()),
  d: v.picklist(['1', '2', '4']),
  r: v.pipe(v.string(), v.regex(/^\d+(\.\d+)?$/)),
  p: v.optional(
    v.pipe(
      v.string(),
      v.rawCheck(({ dataset, addIssue }) => {
        if (!dataset.typed) return
        try {
          if (v.is(props, JSON.parse(dataset.value))) return
        } catch {}
        addIssue({ message: 'p must be a JSON object' })
      }),
    ),
  ),
  exp: v.pipe(v.string(), v.digits()),
  sig: v.string(),
})

export type TrmnlScreenImageQuery = v.InferOutput<typeof trmnlScreenImageQuerySchema>
