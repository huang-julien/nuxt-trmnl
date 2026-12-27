import * as v from 'valibot'
import { json, positive, props, side } from '../schema/common'

/** `/__trmnl__/<screen>.png?width=&height=&depth=&dpr=&props=` */
export const trmnlPreviewQuerySchema = v.object({
  width: v.optional(side),
  height: v.optional(side),
  depth: v.optional(
    v.pipe(
      v.picklist(['1', '2', '4'], 'depth must be 1, 2 or 4'),
      v.transform((value) => Number(value) as 1 | 2 | 4),
    ),
  ),
  dpr: v.optional(positive),
  props: v.optional(v.pipe(json('props'), props)),
})
