import { fileURLToPath } from 'node:url'

import { describe, it, expect } from 'vitest'
import { $fetch, fetch, setup, url } from '@nuxt/test-utils'

await setup({
  rootDir: fileURLToPath(new URL('../fixtures/nuxt-v5', import.meta.url)),
  build: true,
  nuxtConfig: {
    server: { builder: '@nuxt/vite-server' },
  },
})

describe('server builder without nitro', () => {
  it('falls back to the none provider', async () => {
    const html = await $fetch<string>('/')
    expect(html).toContain('src="/images/nuxt.png"')
    expect(html).not.toContain('/_ipx/')
  })

  it('serves the unoptimised image', async () => {
    const res = await fetch(url('/images/nuxt.png'))
    expect(res.headers.get('content-type')).toBe('image/png')
  })
})
