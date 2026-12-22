import { arch, platform } from 'node:os'
import { readdir } from 'node:fs/promises'
import { join, relative } from 'pathe'
import { useNuxt, createResolver, tryUseNitro, useLogger, resolveServerVariant, addServerHandler } from '@nuxt/kit'
import type { NitroEventHandler } from 'nitropack'
import { defu } from 'defu'
import { hasProtocol } from 'ufo'
import type { ProviderSetup } from './types'
import type { IPXRuntimeConfig } from './runtime/providers/ipx'

type IPXSetupT = (setupOptions?: { isStatic: boolean }) => ProviderSetup

export const ipxSetup: IPXSetupT = setupOptions => (providerOptions, moduleOptions) => {
  const resolver = createResolver(import.meta.url)
  const nitro = tryUseNitro()
  const nuxt = useNuxt()

  const ipxBaseURL = providerOptions.options?.baseURL || '/_ipx'

  // Avoid overriding user custom handler
  const hasUserProvidedIPX = nuxt.options.serverHandlers.find(handler => handler.route?.startsWith(ipxBaseURL))
    || nuxt.options.devServerHandlers.find(handler => handler.route?.startsWith(ipxBaseURL))
    || hasProtocol(ipxBaseURL, { acceptRelative: true })

  if (hasUserProvidedIPX) {
    return
  }

  // Options
  const relativeDir = nitro && relative(nitro.options.output.serverDir, nitro.options.output.publicDir)
  const ipxOptions: IPXRuntimeConfig = {
    ...providerOptions.options,
    baseURL: ipxBaseURL,
    alias: {
      ...moduleOptions.alias,
      ...providerOptions.options?.alias,
    },
    fs: (providerOptions.options?.fs !== false) && {
      dir: relativeDir && !nuxt.options.dev ? relativeDir : moduleOptions.dirs,
      ...providerOptions.options?.fs,
    },
    http: (providerOptions.options?.http !== false) && {
      domains: moduleOptions.domains,
      ...providerOptions.options?.http,
    },
  }

  if (!nitro) {
    const runtimeConfig = nuxt.options.runtimeConfig as { ipx?: IPXRuntimeConfig }
    runtimeConfig.ipx = defu(runtimeConfig.ipx, ipxOptions)
    addServerHandler({
      route: `${ipxBaseURL}/**`,
      handler: {
        nuxt: resolver.resolve('./runtime/server/routes/_ipx'),
        nitro2: resolver.resolve('./runtime/server/routes/_ipx.legacy'),
      },
    })
    return
  }

  nitro.options._config.runtimeConfig = nitro.options._config.runtimeConfig || {}
  nitro.options.runtimeConfig.ipx = defu(nitro.options.runtimeConfig.ipx, ipxOptions)

  const handler = resolveServerVariant({
    nuxt: resolver.resolve('./runtime/server/routes/_ipx'),
    nitro2: resolver.resolve('./runtime/server/routes/_ipx.legacy'),
  })

  if (!handler) {
    return
  }

  const ipxHandler = {
    route: `${ipxBaseURL}/**`,
    middleware: false,
    handler,
  } satisfies NitroEventHandler

  if (!setupOptions?.isStatic || nitro.options.dev) {
    nitro.options.handlers.push(ipxHandler)
  }

  // Prerenderer
  if (!nitro.options.dev) {
    nitro.options._config.runtimeConfig.ipx = defu({ fs: { dir: moduleOptions.dirs } }, ipxOptions)
    nitro.options._config.handlers!.push(ipxHandler)
  }

  if (!nuxt.options.dev && !setupOptions?.isStatic) {
    nitro.hooks.hook('compiled', async () => {
      const logger = useLogger('@nuxt/image')
      const target = `${platform}-${arch}`
      const tracedFiles = await readdir(join(nitro.options.output.serverDir, 'node_modules/@img')).catch(() => [])
      if (!tracedFiles.length) {
        logger.warn(`\`sharp\` binaries for \`${target}\` cannot be found. Please report this as a bug with a reproduction at \`https://github.com/nuxt/image\`.`)
      }
      else {
        logger.info(`\`sharp\` binaries have been included in your build for \`${target}\`. Make sure you deploy to the same architecture.`)
        logger.debug(` - dependencies traced: ${tracedFiles.map(f => `@img/${f}`).join(', ')}`)
      }
    })
  }
}

declare module 'nitropack' {
  interface NitroRuntimeConfig {
    ipx?: IPXRuntimeConfig
  }
}
