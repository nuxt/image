import { mount } from '@vue/test-utils'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { NuxtSource } from '#components'
import { useImage } from '#imports'
import cloudinary from '../../src/runtime/providers/cloudinary'

describe('NuxtSource', () => {
  it('renders a responsive source with its own media query and aspect ratio', () => {
    const source = mount(NuxtSource, {
      props: {
        src: '/portrait.png',
        media: '(max-width: 600px)',
        format: 'webp',
        type: 'image/webp',
        width: 1200,
        height: 1600,
        sizes: '375:100vw 600:100vw',
        densities: '1x',
      },
    })
    expect(source.element.tagName).toBe('SOURCE')
    expect(source.attributes()).toMatchObject({
      media: '(max-width: 600px)',
      type: 'image/webp',
      width: '1200',
      height: '1600',
      sizes: '(max-width: 599px) 100vw, 100vw',
      srcset: '/_ipx/f_webp&s_375x500/portrait.png 375w, /_ipx/f_webp&s_600x800/portrait.png 600w',
    })
    expect(source.attributes('src')).toBeUndefined()
  })

  it('uses densities without sizes and updates candidates when the source changes', async () => {
    const source = mount(NuxtSource, { props: { src: '/first.png', width: 300 } })
    expect(source.attributes('sizes')).toBeUndefined()
    expect(source.attributes('srcset')).toBe('/_ipx/w_300/first.png 1x, /_ipx/w_600/first.png 2x')
    await source.setProps({ src: '/second.png' })
    expect(source.attributes('srcset')).toContain('/_ipx/w_300/second.png 1x')
  })

  it('preserves a remote URL outside the configured IPX domains', () => {
    const src = 'https://external.example/original.png'
    const source = mount(NuxtSource, { props: { src, format: 'webp', densities: '1x' } })
    expect(source.attributes('srcset')).toBe(`${src} 1x`)
  })

  it('only emits a MIME hint explicitly supplied by the caller', async () => {
    const source = mount(NuxtSource, { props: { src: '/image.png', format: 'webp' } })
    expect(source.attributes('type')).toBeUndefined()
    await source.setProps({ type: 'image/webp' })
    expect(source.attributes('type')).toBe('image/webp')
    await source.setProps({ type: '', media: '' })
    expect(source.attributes('type')).toBeUndefined()
    expect(source.attributes('media')).toBeUndefined()
  })

  it('renders attributes when an initially empty source becomes available', async () => {
    const warn = vi.spyOn(console, 'warn')
    onTestFinished(() => warn.mockRestore())
    const source = mount(NuxtSource, { props: { src: '' }, attrs: { id: 'mobile' } })
    expect(source.find('source').exists()).toBe(false)
    await source.setProps({ src: '/image.png' })
    expect(source.get('source').attributes('id')).toBe('mobile')
    expect(warn.mock.calls.flat().join(' ')).not.toContain('Extraneous non-props attributes')
  })

  it('combines preset sizes, densities and modifiers with the configured quality', async () => {
    const options = useImage().options
    const original = { presets: options.presets, quality: options.quality }
    onTestFinished(() => {
      Object.assign(options, original)
    })
    options.quality = 70
    options.presets = { portrait: { sizes: '300px', densities: '1x', modifiers: { format: 'webp' } } }
    const source = mount(NuxtSource, { props: { src: '/image.png', preset: 'portrait' } })
    expect(source.attributes('sizes')).toBe('300px')
    expect(source.attributes('srcset')).toMatch(/^[^,]*300w$/)
    expect(source.attributes('srcset')).toContain('f_webp')
    expect(source.attributes('srcset')).toContain('q_70')
    await source.setProps({ sizes: '200px', densities: '2x', quality: 85, format: 'avif' })
    expect(source.attributes('sizes')).toBe('200px')
    expect(source.attributes('srcset')).toMatch(/^[^,]*400w$/)
    expect(source.attributes('srcset')).toContain('f_avif')
    expect(source.attributes('srcset')).toContain('q_85')
  })

  it('passes provider-specific modifiers to Cloudinary', () => {
    const options = useImage().options
    const original = options.providers
    onTestFinished(() => {
      options.providers = original
    })
    options.providers = Object.assign({}, original, {
      cloudinary: { setup: cloudinary, defaults: { baseURL: 'https://res.cloudinary.com/demo/image/upload' } },
    })
    const wrapper = mount({
      components: { NuxtSource },
      template: `<picture><NuxtSource src="/portrait.jpg" provider="cloudinary" :modifiers="{ gravity: 'face' }" densities="1x" /></picture>`,
    })
    const srcset = wrapper.get('source').attributes('srcset')
    expect(srcset).toContain('https://res.cloudinary.com/demo/image/upload/')
    expect(srcset).toContain('g_face')
    expect(srcset).toMatch(/\/portrait(?:\.jpg)? 1x$/)
  })
})
