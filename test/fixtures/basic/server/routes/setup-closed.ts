import { getQuery } from 'nuxt/server'
import { defineTrmnlSetupHandler } from '#trmnl/server'

// Answers that are not a yes: nothing (a JavaScript caller, a forgotten `return`), a number, an empty string.
const answers: Record<string, unknown> = { number: 1, empty: '', text: 'Welcome' }

export default defineTrmnlSetupHandler((event) => answers[String(getQuery(event).answer)] as never)
