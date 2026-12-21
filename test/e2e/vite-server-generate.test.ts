import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'

import { describe, it, expect } from 'vitest'
import { setup, useTestContext } from '@nuxt/test-utils'
import { getNuxtVersion } from '@nuxt/kit'
import { resolve } from 'pathe'
import { glob } from 'tinyglobby'

await setup({
  rootDir: fileURLToPath(new URL('../fixtures/nuxt-v5', import.meta.url)),
  build: true,
  server: false,
  nuxtConfig: {
    server: { builder: '@nuxt/vite-server' },
    nitro: { static: true },
    prerender: { routes: ['/'] },
  },
})

describe('server builder without nitro (prerendered)', () => {
  it('prerenders ipx images', async () => {
    const ctx = useTestContext()
    const outputDir = resolve(ctx.nuxt!.options.nitro.output?.dir || '', 'public')

    const html = await readFile(resolve(outputDir, 'index.html'), 'utf-8')
    const files = await glob('_ipx/**/*', { cwd: outputDir })

    if (Number.parseInt(getNuxtVersion(ctx.nuxt!)) < 5) {
      expect(html).toContain('src="/images/nuxt.png"')
      expect(html).not.toContain('/_ipx/')
      expect(files).toEqual([])
      return
    }

    expect(html).toContain('src="/_ipx/s_300x300/images/nuxt.png"')

    expect(files.sort()).toMatchInlineSnapshot(`
      [
        "_ipx/f_png&s_1024x1024/images/nuxt.png",
        "_ipx/f_png&s_1280x1280/images/nuxt.png",
        "_ipx/f_png&s_1536x1536/images/nuxt.png",
        "_ipx/f_png&s_2048x2048/images/nuxt.png",
        "_ipx/f_png&s_2560x2560/images/nuxt.png",
        "_ipx/f_png&s_3072x3072/images/nuxt.png",
        "_ipx/f_png&s_640x640/images/nuxt.png",
        "_ipx/f_png&s_768x768/images/nuxt.png",
        "_ipx/f_webp&s_1024x1024/images/nuxt.png",
        "_ipx/f_webp&s_1280x1280/images/nuxt.png",
        "_ipx/f_webp&s_1536x1536/images/nuxt.png",
        "_ipx/f_webp&s_2048x2048/images/nuxt.png",
        "_ipx/f_webp&s_2560x2560/images/nuxt.png",
        "_ipx/f_webp&s_3072x3072/images/nuxt.png",
        "_ipx/f_webp&s_640x640/images/nuxt.png",
        "_ipx/f_webp&s_768x768/images/nuxt.png",
        "_ipx/s_300x300/images/nuxt.png",
        "_ipx/s_600x600/images/nuxt.png",
      ]
    `)
  })
})
