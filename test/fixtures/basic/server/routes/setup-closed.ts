import { getQuery } from 'nuxt/server'
import { defineTrmnlSetupHandler } from '#trmnl/server'

// Answers that are not a yes: nothing (a JavaScript caller, a forgotten `return`), a number, an empty string, an object without a key.
const answers: Record<string, unknown> = {
  number: 1,
  empty: '',
  text: 'Welcome',
  'no-key': { message: 'Welcome' },
  'empty-key': { apiKey: '' },
  'number-key': { apiKey: 1 },
  key: { apiKey: 'custom', message: 'Welcome' },
}

export default defineTrmnlSetupHandler((event) => answers[String(getQuery(event).answer)] as never)
