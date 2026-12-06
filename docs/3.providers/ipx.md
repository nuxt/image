---
title: IPX
description: IPX is the built-in and self hosted image optimizer for Nuxt Image.
links:
  - label: Source
    icon: i-simple-icons-github
    to: https://github.com/nuxt/image/blob/main/src/runtime/providers/ipx.ts
    size: xs
---

Nuxt Image comes with a [preconfigured instance](/modules/image/providers#default-provider) of [unjs/ipx](https://github.com/unjs/ipx) - an open source, self-hosted image optimizer based on [lovell/sharp](https://github.com/lovell/sharp).

## Additional Modifiers

You can use [additional modifiers](https://github.com/unjs/ipx/#modifiers) supported by IPX.

**Example:**

```vue
<NuxtImg
  src="/image.png"
  :modifiers="{ grayscale: true, tint: '#00DC82' }"
/>
```

## Input Formats

The `/_ipx` endpoint decodes images with [sharp](https://github.com/lovell/sharp) (libvips). By default only common web image formats are accepted as input: JPEG, PNG, WebP, GIF, SVG, AVIF and HEIC. A source in any other format is rejected with a `403` before it is decoded.

::warning
To accept additional formats (for example TIFF) from sources you trust, list them with `allowedInputFormats`. The format is the one detected from the source bytes, not the file extension:

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  image: {
    ipx: {
      allowedInputFormats: ['jpeg', 'png', 'webp', 'gif', 'svg', 'avif', 'heic', 'tiff'],
    },
  },
})
```

The same option can be set at runtime through the `NUXT_IPX_ALLOWED_INPUT_FORMATS` environment variable as a comma-separated list.

For sources that are not fully trusted, `restrictDecoders` additionally blocks the decoders of every other format. It is opt-in: it changes process-wide libvips state, so code outside the `/_ipx` endpoint using sharp in the same process will no longer be able to decode the blocked formats either.
::

## Runtime Configuration

The `runtimeConfig.ipx` options configure the server-side IPX handler. You can override them when the server starts with Nuxt runtime environment variables. For example, use `NUXT_IPX_HTTP_DOMAINS` to override `http.domains`.

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  runtimeConfig: {
    ipx: {
      baseURL: '/_ipx',
      alias: {
        someAlias: '',
      },
      http: {
        domains: [],
      },
    },
  },
})
```

The separate top-level `image.domains` option controls which remote inputs the image URL resolver passes to IPX. It is included in the generated image options at build time, so changing `runtimeConfig.ipx.http.domains` does not add a host to this allowlist. To change the resolver's domains while the application is running, update `useImage().options.domains` from a Nuxt plugin.
