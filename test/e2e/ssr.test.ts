import { fileURLToPath } from 'node:url'

import { describe, it, expect } from 'vitest'
import { $fetch, setup, createPage, url, fetch } from '@nuxt/test-utils'

import { providers } from '../../playground/app/providers'

const transparentPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')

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
        const requestUrl = route.request().url()
        requests.push(requestUrl)
        if (!requestUrl.startsWith(url('/'))) {
          return route.fulfill({
            status: 200,
            contentType: 'image/png',
            body: transparentPng,
          })
        }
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

  it('does not preconnect unless the image opts in', async () => {
    const page = await createPage()
    await page.goto(url('/preconnect-opt-out'))
    await page.waitForSelector('img')

    const origins = await page.$$eval('head link[rel="preconnect"]', links => links.map(link => link.getAttribute('href')))

    expect(origins).toEqual([])

    await page.close()
  })

  it('preconnects to a remote provider origin', async () => {
    const page = await createPage()
    await page.goto(url('/provider/cloudinary'))
    await page.waitForSelector('img')

    const origins = await page.$$eval('head link[rel="preconnect"]', links => links.map(link => link.getAttribute('href')))

    expect(origins).toContain('https://res.cloudinary.com')
    expect(origins.filter(origin => origin === 'https://res.cloudinary.com')).toHaveLength(1)

    await page.close()
  })

  it('does not preconnect for same-origin images', async () => {
    const page = await createPage()
    await page.goto(url('/img-preload'))
    await page.waitForSelector('img')

    const origins = await page.$$eval('head link[rel="preconnect"]', links => links.map(link => link.getAttribute('href')))

    expect(origins).toEqual([])

    await page.close()
  })

  it('preconnects for a remote provider rendered by NuxtPicture', async () => {
    const page = await createPage()
    await page.goto(url('/picture-preconnect'))
    await page.waitForSelector('img')

    const origins = await page.$$eval('head link[rel="preconnect"]', links => links.map(link => link.getAttribute('href')))

    expect(origins).toContain('https://res.cloudinary.com')

    await page.close()
  })

  it('mirrors crossorigin on the preconnect hint and keeps connection modes distinct', async () => {
    const page = await createPage()
    await page.goto(url('/preconnect-crossorigin'))
    await page.waitForSelector('img')

    const hints = await page.$$eval('head link[rel="preconnect"]', links => links.map(link => ({
      href: link.getAttribute('href'),
      crossorigin: link.getAttribute('crossorigin'),
    })))

    // Three images share one origin, but only two connection modes were requested
    expect(hints).toHaveLength(2)
    expect(hints).toContainEqual({ href: 'https://res.cloudinary.com', crossorigin: 'anonymous' })
    expect(hints).toContainEqual({ href: 'https://res.cloudinary.com', crossorigin: null })

    await page.close()
  })

  it('preconnects to a remote placeholder origin', async () => {
    const page = await createPage()
    // the placeholder is the rendered `src`, so only its origin should be hinted
    await page.goto(url('/preconnect-placeholder'), { waitUntil: 'domcontentloaded' })

    const origins = await page.$$eval('head link[rel="preconnect"]', links => links.map(link => link.getAttribute('href')))

    expect(origins).toEqual(['https://res.cloudinary.com'])

    await page.close()
  })

  it('ignores data, non-http(s) and same-origin sources', async () => {
    const page = await createPage()
    await page.goto(url('/preconnect-ignored'), { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('img')

    const origins = await page.$$eval('head link[rel="preconnect"]', links => links.map(link => link.getAttribute('href')))

    expect(origins).toEqual([])

    await page.close()
  })

  it('keeps protocol-relative hints distinct from explicit http origins', async () => {
    const page = await createPage()
    await page.goto(url('/preconnect-protocol-relative'), { waitUntil: 'domcontentloaded' })

    const hints = await page.$$eval('head link[rel="preconnect"]', links => links.map(link => ({
      href: link.getAttribute('href'),
      hid: link.getAttribute('data-hid'),
    })))

    expect(hints).toHaveLength(3)
    expect(hints).toContainEqual({ href: '//res.cloudinary.com', hid: 'preconnect://res.cloudinary.com' })
    expect(hints).toContainEqual({ href: 'http://res.cloudinary.com', hid: 'preconnect:http://res.cloudinary.com' })
    // an explicit port default for http is still not default for the https page that may serve it
    expect(hints).toContainEqual({ href: '//res.cloudinary.com:80', hid: 'preconnect://res.cloudinary.com:80' })

    await page.close()
  })

  it('matches the picture preconnect hint to the crossorigin the image renders', async () => {
    const page = await createPage()
    await page.goto(url('/preconnect-crossorigin-picture'), { waitUntil: 'domcontentloaded' })

    const rendered = await page.$$eval('picture img', imgs => imgs.map(img => img.getAttribute('crossorigin')))
    const hints = await page.$$eval('head link[rel="preconnect"]', links => links.map(link => ({
      href: link.getAttribute('href'),
      crossorigin: link.getAttribute('crossorigin'),
    })))

    // `imgAttrs` is applied after the prop, so it wins: 'use-credentials' and '' (anonymous)
    expect(rendered).toEqual(['use-credentials', ''])
    expect(hints).toHaveLength(2)
    expect(hints).toContainEqual({ href: 'https://res.cloudinary.com', crossorigin: 'use-credentials' })
    expect(hints).toContainEqual({ href: 'https://res.cloudinary.com', crossorigin: 'anonymous' })

    await page.close()
  })
})
