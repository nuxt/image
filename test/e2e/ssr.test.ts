import { fileURLToPath } from 'node:url'

import { describe, it, expect } from 'vitest'
import { $fetch, setup, createPage, url, fetch } from '@nuxt/test-utils'

import { providers } from '../../playground/app/providers'

await setup({
  rootDir: fileURLToPath(new URL('../../playground', import.meta.url)),
  browser: true,
  nuxtConfig: {
    image: {
      inject: false,
      provider: 'ipx',
    },
  },
})

describe('browser (ssr: true)', () => {
  for (const provider of providers) {
    it(`${provider.name} should render images`, { timeout: 60000 }, async () => {
      const providerPath = `/provider/${provider.name}`

      const page = await createPage()

      const requests: string[] = []
      await page.route('**', (route) => {
        requests.push(route.request().url())
        return route.continue()
      })

      await page.goto(url(providerPath), { waitUntil: 'networkidle' })

      await page.waitForSelector('img')
      const images = await page.getByRole('img').all()

      expect(images).toHaveLength(provider.samples.length)

      const sources = await Promise.all(images.map(el => el.evaluate(e => e.getAttribute('src'))))

      await expect({
        sources,
        requests: requests
          .map(r => r.replace(url('/'), '/')).filter(r => r !== providerPath && !r.match(/\.(js|css)/))
          .sort(),
      }).toMatchFileSnapshot(`./__snapshots__/${provider.name}.json5`)

      for (const source of sources) {
        if (source) {
          expect(() => decodeURIComponent(source)).not.toThrow()
        }
      }

      await page.close()
    })
  }

  it('preloads image with correct attributes', async () => {
    const page = await createPage()
    await page.goto(url('/img-preload'))

    const link1 = page.locator('head link[rel="preload"][as="image"][href="/_ipx/s_500x500/images/colors-no-densities-or-sizes-prop.jpg"]')
    expect(await link1.getAttribute('imagesizes')).toBeNull()
    expect(await link1.getAttribute('imagesrcset')).toBeNull()

    const link2 = page.locator('head link[rel="preload"][as="image"][href="/_ipx/s_1000x1000/images/colors-with-densities-and-no-sizes-prop.jpg"]')
    expect(await link2.getAttribute('imagesizes')).toBeNull()
    expect(await link2.getAttribute('imagesrcset')).not.toBeNull()

    const link3 = page.locator('head link[rel="preload"][as="image"][href="/_ipx/s_1000x1000/images/colors-with-densities-and-sizes-prop.jpg"]')
    expect(await link3.getAttribute('imagesizes')).not.toBeNull()
    expect(await link3.getAttribute('imagesrcset')).not.toBeNull()

    const link4 = page.locator('head link[rel="preload"][as="image"][href="/_ipx/s_1000x1000/images/colors-with-densities-sizes-and-fetchprio-prop.jpg"]')
    expect(await link4.getAttribute('imagesizes')).not.toBeNull()
    expect(await link4.getAttribute('imagesrcset')).not.toBeNull()
    expect(await link4.getAttribute('fetchpriority')).toBe('high')

    await page.close()
  })

  it('renders the placeholder as a background on the real image', async () => {
    const html = await $fetch<string>('/placeholder')

    const images = html.match(/<img\b[^>]*>/g) || []
    expect(images).toHaveLength(4)

    expect(images[0]).toContain('srcset="/_ipx/s_1200x800/images/colors.jpg 1x, /_ipx/s_2400x1600/images/colors.jpg 2x"')
    expect(images[0]).toContain('src="/_ipx/s_1200x800/images/colors.jpg"')
    expect(images[0]).toContain('background-image:url(&quot;/_ipx/q_50&amp;blur_3&amp;s_9x6/images/colors.jpg&quot;)')

    expect(images[3]).toContain('loading="lazy"')
    expect(images[3]).toContain('src="/_ipx/s_1200x800/images/damavand.jpg"')

    expect(html).toContain('<link rel="preload" as="image" href="/_ipx/s_1200x800/images/everest.jpg">')
  })

  it('requests the full image once and respects loading="lazy"', async () => {
    const page = await createPage(undefined, { deviceScaleFactor: 2 })
    const requests: string[] = []

    page.on('request', (request) => {
      requests.push(request.url())
    })

    await page.goto(url('/placeholder'), { waitUntil: 'networkidle' })

    const imageRequests = requests
      .map(request => request.replace(url('/'), '/'))
      .filter(request => request.includes('/images/') && !request.includes('blur_3'))

    expect(imageRequests.filter(request => request.includes('/images/nuxt.png'))).toEqual(['/_ipx/s_1200x800/images/nuxt.png'])
    expect(imageRequests.filter(request => request.includes('/images/damavand.jpg'))).toEqual([])

    await page.waitForFunction(() => document.querySelector<HTMLImageElement>('img[alt="Nuxt"]')?.complete)

    const loadedStyle = await page.locator('img[alt="Nuxt"]').getAttribute('style')

    expect(loadedStyle || '').not.toContain('background-image')
    expect(await page.locator('img[alt="Damavand"]').getAttribute('style')).toContain('background-image')

    await page.close()
  })

  it('should emit load and error events', async () => {
    const page = await createPage()
    const logs: string[] = []

    page.on('console', (msg) => {
      logs.push(msg.text())
    })

    await page.goto(url('/events'), { waitUntil: 'networkidle' })

    expect(logs.filter(log => log === 'Image was loaded').length).toBe(4)
    expect(logs.filter(log => log === 'Error loading image').length).toBe(2)

    await page.close()
  })

  it('reports an image that failed before hydration under a strict CSP', async () => {
    const page = await createPage()
    const logs: string[] = []

    page.on('console', (msg) => {
      logs.push(msg.text())
    })

    await page.goto(url('/csp-placeholder'), { waitUntil: 'networkidle' })

    expect(logs.filter(log => log === 'CSP image error')).toHaveLength(1)
    expect(logs.filter(log => log === 'CSP image loaded')).toHaveLength(0)
    expect(await page.locator('img').first().getAttribute('style') || '').toContain('background-image')

    await page.close()
  })

  it('works with runtime ipx', async () => {
    const res = await fetch(url('/_ipx/s_300x300/images/colors.jpg'))
    expect(res.headers.get('content-type')).toBe('image/jpeg')
  })

  it('refuses TIFF input to /_ipx by default', async () => {
    const res = await fetch(url('/_ipx/w_32/images/benign.tif'))
    expect(res.status).toBe(403)
  })

  it('still encodes TIFF output from other formats', async () => {
    const res = await fetch(url('/_ipx/f_tiff/images/colors.jpg'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('image/tiff')
  })

  it('works with server-side useImage', async () => {
    expect(await $fetch('/api/image' as any)).toMatchInlineSnapshot(`
      {
        "format": "webp",
        "url": "/_ipx/f_webp&q_75/image.jpg",
      }
    `)
  })
})
