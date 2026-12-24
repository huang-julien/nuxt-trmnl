import * as v from 'valibot'

/** The Alias and Redirect handlers: `?token=`. The callback of the handler may read more. */
export const trmnlDashboardQuerySchema = v.looseObject({ token: v.string() })
