import { describe, expect, it } from 'vitest'
import { shortenWithAlias } from '../../src/runtime/utils'

describe('shortenWithAlias', () => {
  const aliases = {
    '/unsplash': 'https://images.unsplash.com',
    '/media-storage': 'https://media-storage.com/',
  }

  it('replaces the start of a full URL with its alias', () => {
    expect(shortenWithAlias('https://images.unsplash.com/photo-123', aliases)).toBe('/unsplash/photo-123')
  })

  it('keeps the query string', () => {
    expect(shortenWithAlias('https://images.unsplash.com/photo-123?auto=format&w=100', aliases)).toBe('/unsplash/photo-123?auto=format&w=100')
  })

  it('works when the alias target has a trailing slash', () => {
    expect(shortenWithAlias('https://media-storage.com/photo.jpg', aliases)).toBe('/media-storage/photo.jpg')
  })

  it('does not match a different domain that starts with the same text', () => {
    expect(shortenWithAlias('https://images.unsplash.com.evil.net/photo-123', aliases)).toBe('https://images.unsplash.com.evil.net/photo-123')
  })

  it('does not match when the alias target only appears later in the URL', () => {
    const url = 'https://proxy.example.com/?url=https://images.unsplash.com/photo-123'
    expect(shortenWithAlias(url, aliases)).toBe(url)
  })

  it('does not shorten when ipx would resolve the alias to a different URL', () => {
    const overlapping = {
      '/img/icons': 'https://icons.example.com',
      '/img': 'https://images.example.com',
    }
    // `/img/icons/a.png` would be resolved by ipx with `/img/icons` first
    expect(shortenWithAlias('https://images.example.com/icons/a.png', overlapping)).toBe('https://images.example.com/icons/a.png')
    expect(shortenWithAlias('https://images.example.com/photo.png', overlapping)).toBe('/img/photo.png')
  })

  it('does not change local paths', () => {
    expect(shortenWithAlias('/unsplash/photo-123', aliases)).toBe('/unsplash/photo-123')
  })

  it('returns the input unchanged when no alias matches', () => {
    expect(shortenWithAlias('https://example.com/photo-123', aliases)).toBe('https://example.com/photo-123')
    expect(shortenWithAlias('https://example.com/photo-123', {})).toBe('https://example.com/photo-123')
    expect(shortenWithAlias('https://example.com/photo-123', undefined)).toBe('https://example.com/photo-123')
  })
})
