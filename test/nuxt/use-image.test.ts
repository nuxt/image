import { describe, it, expect } from 'vitest'
import defu from 'defu'
import { imageOptions } from '#build/image-options.mjs'
import { createImage } from '@nuxt/image/runtime'
import ipx from '../../src/runtime/providers/ipx'
import ipxStatic from '../../src/runtime/providers/ipxStatic'
import none from '../../src/runtime/providers/none'
import type { CreateImageOptions } from '@nuxt/image'
import { createError, useImage, useRuntimeConfig } from '#imports'

describe('image helper', () => {
  it.skip('Generate placeholder', async () => {
    // TODO: see https://github.com/nuxt/image/issues/189)
    // const placeholder = nuxtContext.$img?.getPlaceholder('/test.png')
    // expect(placeholder).toMatchInlineSnapshot('/_image/local/_/w_30/test.png')
  })

  it('Generate image with IPX', () => {
    const { url } = useImage().getImage('/test.png', { provider: 'ipx' })!
    expect(url).toMatchInlineSnapshot('"/_ipx/_/test.png"')
  })

  it('Deny undefined provider', () => {
    expect(() => useImage().getImage('/test.png', {
      // @ts-expect-error invalid provider
      provider: 'invalid',
    })).toThrow(Error)
  })

  it('Deny undefined preset', () => {
    expect(() => useImage().getImage('/test.png', { preset: 'invalid' })).toThrow(Error)
  })

  it('is correctly typed for provider options', () => {
    useImage().getImage('/test.png', {
      provider: 'ipx',
      modifiers: {
        sharpen: 0.75,
        // @ts-expect-error this is not a valid modifier for ipx
        alkj: false,
      },
    })

    // defaults to ipx as default provider
    useImage().getImage('/test.png', {
      modifiers: {
        sharpen: 0.75,
        // @ts-expect-error this is not a valid modifier for ipx
        alkj: false,
      },
    })
  })
})

describe('image helper with alias', () => {
  it('shortens full URLs to their alias with IPX', () => {
    const { url } = createAliasImage().getImage('https://images.unsplash.com/photo-123', { provider: 'ipx', modifiers: { width: 200 } })
    expect(url).toBe('/_ipx/w_200/unsplash/photo-123')
  })

  it('keeps alias src as it is with IPX', () => {
    const { url } = createAliasImage().getImage('/unsplash/photo-123', { provider: 'ipx', modifiers: { width: 200 } })
    expect(url).toBe('/_ipx/w_200/unsplash/photo-123')
  })

  it('does not shorten URLs from domains that are not allowed', () => {
    const { url } = createAliasImage().getImage('https://example.com/photo-123', { provider: 'ipx' })
    expect(url).toBe('https://example.com/photo-123')
  })

  it('shortens full URLs to their alias with static IPX', () => {
    const { url } = createAliasImage('ipxStatic').getImage('https://images.unsplash.com/photo-123')
    expect(url).toBe('/_ipx/_/unsplash/photo-123')
  })

  it('does not shorten full URLs for an external IPX server', () => {
    // An external IPX server doesn't know the aliases configured in Nuxt
    const { url } = createAliasImage('ipx', 'https://ipx.example.com').getImage('https://images.unsplash.com/photo-123')
    expect(url).toBe('https://ipx.example.com/_/https://images.unsplash.com/photo-123')
  })

  it('still expands alias src for providers without alias support', () => {
    const { url } = createAliasImage('none').getImage('/unsplash/photo-123')
    expect(url).toBe('https://images.unsplash.com/photo-123')
  })

  it('does not shorten full URLs for providers without alias support', () => {
    const { url } = createAliasImage('none').getImage('https://images.unsplash.com/photo-123')
    expect(url).toBe('https://images.unsplash.com/photo-123')
  })
})

function createAliasImage(provider = 'ipx', ipxBaseURL?: string) {
  const runtimeConfig = useRuntimeConfig()
  const options: CreateImageOptions = defu({
    domains: ['images.unsplash.com'],
    alias: { '/unsplash': 'https://images.unsplash.com' },
    provider,
    providers: {
      none: { setup: none, defaults: {} },
      ipxStatic: { setup: ipxStatic, defaults: {} },
      ipx: { setup: ipx, defaults: { baseURL: ipxBaseURL } },
    },
  }, {
    ...imageOptions,
    runtimeConfig,
    nuxt: { baseURL: runtimeConfig.app.baseURL, createError },
  })
  return createImage(options)
}
