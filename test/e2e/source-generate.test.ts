import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setup, useTestContext } from '@nuxt/test-utils'
import { Window } from 'happy-dom'
import { imageMeta } from 'image-meta'
import { expect, it } from 'vitest'

await setup({
  rootDir: fileURLToPath(new URL('../../playground', import.meta.url)),
  server: false,
  nuxtConfig: {
    nitro: { static: true, prerender: { routes: ['/picture'], crawlLinks: false } },
  },
})

it('prerenders every candidate advertised by the source in the static HTML', async () => {
  const output = join(useTestContext().nuxt!.options.nitro.output!.dir!, 'public')
  const html = await readFile(join(output, 'picture/index.html'), 'utf8')
  const window = new Window()
  try {
    const document = new window.DOMParser().parseFromString(html, 'text/html')
    const source = document.querySelector('picture source[media="(max-width: 600px)"]')!
    expect(source.getAttribute('type')).toBe('image/webp')
    expect(source.getAttribute('sizes')).toBe('(max-width: 599px) 100vw, 100vw')
    expect(source.getAttribute('width')).toBe('2000')
    expect(source.getAttribute('height')).toBe('3000')
    const candidates = source.getAttribute('srcset')!.split(', ').map(candidate => candidate.split(' '))
    expect(candidates.map(([, descriptor]) => descriptor)).toEqual(['375w', '600w', '750w', '1200w'])
    for (const [path, descriptor] of candidates) {
      expect(path).toMatch(/^\/_ipx\/.*\/images\/everest\.jpg$/)
      const bytes = await readFile(join(output, path!))
      expect(imageMeta(bytes)).toMatchObject({ type: 'webp', width: Number.parseInt(descriptor!) })
    }
  }
  finally {
    await window.happyDOM.close()
  }
})
