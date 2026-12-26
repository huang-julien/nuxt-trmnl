import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { setup, fetch } from '@nuxt/test-utils/e2e'

// Nitro reads a value made of digits from the environment as a number.
const token = '8472910482'

describe('a dashboard token made of digits', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('./fixtures/basic', import.meta.url)),
    env: { NUXT_TRMNL_DASHBOARD_TOKEN: token },
  })

  it('still has to be given', async () => {
    for (const query of ['', '?token', '?token=', '?token=nope', '?token=847291048'])
      for (const route of ['/alias', '/redirect'])
        expect([route + query, (await fetch(route + query)).status]).toEqual([route + query, 404])
  })

  it('opens the handlers', async () => {
    expect((await fetch(`/alias?token=${token}`)).status).toBe(200)
    expect((await fetch(`/redirect?token=${token}`)).status).toBe(200)
  })
})
