import type { CreateImageOptions } from '@nuxt/image'

export function prerenderStaticImages(src = '', srcset = '', event?: CreateImageOptions['event']) {
  if (!import.meta.server || !import.meta.prerender || !event) {
    return
  }

  const paths = [
    src,
    ...srcset.split(', ').map(s => s.trim().split(' ')[0]!.trim()),
  ].filter(s => s && s.includes('/_ipx/'))

  if (!paths.length) {
    return
  }

  if ('context' in event) {
    const nuxt = (event.context.nuxt ||= {}) as { prerenderRoutes?: string[] }
    nuxt.prerenderRoutes ||= []
    nuxt.prerenderRoutes.push(...paths)
  }

  const value = paths.map(p => encodeURIComponent(p)).join(', ')
  if ('headers' in event.res) {
    event.res.headers.append('x-nitro-prerender', value)
  }
  else {
    // h3 v1 (Nitro v2) event
    (event as unknown as { node: { res: { appendHeader: (name: string, value: string) => void } } }).node.res.appendHeader('x-nitro-prerender', value)
  }
}
