import { joinURL, encodePath, hasProtocol } from 'ufo'
import { operationsGenerator } from './ipx'
import type { IPXOptions } from './ipx'
import { defineProvider } from '../utils/provider'
import { shortenWithAlias } from '../utils/index'

export default defineProvider<Partial<IPXOptions>>({
  validateDomains: true,
  supportsAlias: true,
  getImage(src, { modifiers, baseURL }, ctx) {
    if (modifiers.width && modifiers.height) {
      modifiers.resize = `${modifiers.width}x${modifiers.height}`
      delete modifiers.width
      delete modifiers.height
    }

    // Shorten full URLs to their alias, unless images are served by an external ipx server
    if (!baseURL || !hasProtocol(baseURL, { acceptRelative: true })) {
      src = shortenWithAlias(src, ctx.options.alias)
    }

    const params = operationsGenerator(modifiers) || '_'

    if (!baseURL) {
      baseURL = joinURL(ctx.options.nuxt.baseURL, '/_ipx')
    }

    return {
      url: joinURL(baseURL, params, encodePath(src).replace(/\/{2,}/g, '/')),
    }
  },
})
