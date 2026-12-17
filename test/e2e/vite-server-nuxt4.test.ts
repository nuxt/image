import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'

import { describe, it, expect } from 'vitest'
import { setup, useTestContext } from '@nuxt/test-utils'
import { resolve } from 'pathe'

await setup({
  rootDir: fileURLToPath(new URL('../../playground', import.meta.url)),
  build: true,
  server: false,
  nuxtConfig: {
    server: { builder: '@nuxt/vite-server' },
    nitro: { static: true },
    prerender: { routes: ['/img'], crawlLinks: false },
    image: { provider: 'ipx' },
  },
})

describe('nuxt 4 server builder without nitro (prerendered)', () => {
  it('falls back to the none provider', async () => {
    const ctx = useTestContext()
    const outputDir = resolve(ctx.nuxt!.options.nitro.output?.dir || '', 'public')
    const html = await readFile(resolve(outputDir, 'img/index.html'), 'utf-8')
    expect(html).toContain('src="/images/colors.jpg"')
    expect(html).not.toContain('/_ipx/')
  })
})
