import { fileURLToPath } from 'node:url'

import { describe, it, expect } from 'vitest'
import { $fetch, setup } from '@nuxt/test-utils'

await setup({
  rootDir: fileURLToPath(new URL('../fixtures/nuxt-v5', import.meta.url)),
  build: true,
  nuxtConfig: {
    server: { builder: '@nuxt/vite-server' },
    image: {
      provider: 'ipxStatic',
      ipxStatic: { baseURL: 'https://images.example.com' },
    },
  },
})

describe('server builder without nitro (external ipxStatic)', () => {
  it('keeps an external ipxStatic baseURL', async () => {
    const html = await $fetch<string>('/')
    expect(html).toContain('src="https://images.example.com/s_300x300/images/nuxt.png"')
  })
})
