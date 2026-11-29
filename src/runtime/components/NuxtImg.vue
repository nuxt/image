<template>
  <img
    v-if="!custom"
    ref="imgEl"
    :class="showPlaceholder ? placeholderClass : undefined"
    v-bind="imgAttrs"
    :src="mainSrc"
    :style="placeholderStyle"
    @load="onImgLoad"
    @error="onImgError"
  >
  <slot
    v-else
    v-bind="{
      imgAttrs,
      isLoaded: placeholderLoaded,
      src,
    }"
  />
</template>

<script setup lang="ts" generic="Provider extends keyof ConfiguredImageProviders = ProviderDefaults['provider']">
import { computed, onMounted, ref, useAttrs, useTemplateRef } from 'vue'
import type { ImgHTMLAttributes } from 'vue'

import { useImage } from '../composables'
import { prerenderStaticImages } from '../utils/prerender'
import { markFeatureUsage } from '../utils/performance'
import { parseSize } from '../utils'
import { useImageProps } from '../utils/props'
import type { BaseImageProps } from '../utils/props'
import type { ProviderDefaults, ConfiguredImageProviders } from '@nuxt/image'

import { useHead, useNuxtApp, useRequestEvent } from '#imports'

export interface ImageProps<Provider extends keyof ConfiguredImageProviders> extends BaseImageProps<Provider> {
  custom?: boolean
  placeholder?: boolean | string | number | [w: number, h: number, q?: number, b?: number]
  placeholderClass?: string
}

const props = defineProps<ImageProps<Provider>>()

const emit = defineEmits<{
  (event: 'load', payload: Event): unknown
  (event: 'error', payload: string | Event): unknown
}>()

defineSlots<{ default(props: DefaultSlotProps): any }>()

const $img = useImage()
const { providerOptions, normalizedAttrs, imageModifiers } = useImageProps(props)

const sizes = computed(() => $img.getSizes(props.src!, {
  ...providerOptions.value,
  sizes: props.sizes,
  densities: props.densities,
  modifiers: imageModifiers.value,
}))

const placeholderLoaded = ref(false)

const attrs = useAttrs() as ImgHTMLAttributes

// The placeholder is painted as a background on the real `<img>` so the image
// stays in the server HTML and the preload scanner can find it.
const placeholder = computed(() => {
  const placeholder = props.placeholder === '' ? true : props.placeholder

  if (!placeholder) {
    return false
  }

  if (typeof placeholder === 'string') {
    return placeholder
  }

  let width: number
  let height: number
  let quality = 50
  let blur = 3

  if (Array.isArray(placeholder)) {
    width = placeholder[0] ?? 10
    height = placeholder[1] ?? width
    quality = placeholder[2] ?? quality
    blur = placeholder[3] ?? blur
  }
  else if (typeof placeholder === 'number') {
    width = height = placeholder
  }
  else {
    [width, height] = defaultPlaceholderSize()
  }

  return $img(props.src!, {
    ...imageModifiers.value,
    width,
    height,
    quality,
    blur,
  }, providerOptions.value)
})

const showPlaceholder = computed(() => !!placeholder.value && !placeholderLoaded.value)

const placeholderStyle = computed(() => {
  if (!showPlaceholder.value || typeof placeholder.value !== 'string') {
    return
  }

  return {
    backgroundImage: `url("${placeholder.value.replace(/["\\]/g, '\\$&')}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
  }
})

const mainSrc = computed(() =>
  props.sizes
    ? sizes.value.src
    : $img(props.src!, imageModifiers.value, providerOptions.value),
)

const src = computed(() => props.custom && showPlaceholder.value && typeof placeholder.value === 'string' ? placeholder.value : mainSrc.value)

const imgAttrs = computed(() => ({
  ...normalizedAttrs.value,
  'data-nuxt-img': '',
  ...(props.custom && showPlaceholder.value)
    ? {}
    : { sizes: sizes.value.sizes, srcset: sizes.value.srcset },
  ...import.meta.server ? { onerror: 'this.setAttribute(\'data-error\', 1)' } : {},
  ...attrs,
}))

if (import.meta.server && props.preload) {
  const hasMultipleDensities = sizes.value.srcset.includes('x, ')
  const isResponsive = hasMultipleDensities || !!sizes.value.sizes

  useHead({
    link: [{
      rel: 'preload',
      as: 'image',
      nonce: props.nonce,
      crossorigin: normalizedAttrs.value.crossorigin,
      href: isResponsive ? sizes.value.src : mainSrc.value,
      ...(sizes.value.sizes && { imagesizes: sizes.value.sizes }),
      ...(isResponsive && { imagesrcset: sizes.value.srcset }),
      ...(typeof props.preload !== 'boolean' && props.preload.fetchPriority
        ? { fetchpriority: props.preload.fetchPriority }
        : {}),
    }],
  })
}

// Prerender static images
if (import.meta.server && import.meta.prerender) {
  prerenderStaticImages(mainSrc.value, sizes.value.srcset, useRequestEvent())
  if (typeof placeholder.value === 'string') {
    prerenderStaticImages(placeholder.value, '', useRequestEvent())
  }
}

const initialLoad = useNuxtApp().isHydrating
const imgEl = useTemplateRef('imgEl')

defineExpose({ imgEl })

function defaultPlaceholderSize(): [number, number] {
  const width = parseSize(props.width)
  const height = parseSize(props.height)

  if (!width || !height) {
    return [10, 10]
  }

  // The placeholder keeps the aspect ratio of the image so that it does not
  // shift the layout when the real image takes over.
  let size: [number, number] = [10, Math.max(1, Math.round(10 * height / width))]
  let bestError = Math.abs(size[0] / size[1] - width / height)

  for (let candidateWidth = 8; candidateWidth <= 20 && bestError > 0; candidateWidth++) {
    const candidateHeight = Math.max(1, Math.round(candidateWidth * height / width))
    const error = Math.abs(candidateWidth / candidateHeight - width / height)

    if (error < bestError) {
      size = [candidateWidth, candidateHeight]
      bestError = error
    }
  }

  return size
}

function onImgLoad(event: Event) {
  placeholderLoaded.value = true
  emit('load', event)
}

function onImgError(event: Event) {
  emit('error', event)
}

onMounted(() => {
  if (props.placeholder || props.custom) {
    markFeatureUsage('nuxt-image')
  }

  if (props.custom) {
    const img = new Image()

    if (mainSrc.value) {
      img.src = mainSrc.value
    }

    if (props.sizes) {
      img.sizes = sizes.value.sizes || ''
      img.srcset = sizes.value.srcset
    }

    // img.decode() can avoid jank and flash
    // see https://www.tunetheweb.com/blog/what-does-the-image-decoding-attribute-actually-do/
    if (img.decode) {
      img.decode()
        .then(() => {
          placeholderLoaded.value = true
          emit('load', new Event('load'))
        })
        .catch((error) => {
          emit('error', error)
        })
    }
    else {
      // fallback for browsers that don't support decode() API
      img.onload = (event) => {
        placeholderLoaded.value = true
        emit('load', event)
      }

      img.onerror = (event) => {
        emit('error', event)
      }
    }

    return
  }

  if (!imgEl.value) {
    return
  }

  if (imgEl.value.complete) {
    if (imgEl.value.getAttribute('data-error')) {
      if (initialLoad) {
        emit('error', new Event('error'))
      }
    }
    else {
      placeholderLoaded.value = true

      if (initialLoad) {
        emit('load', new Event('load'))
      }
    }
  }
})
</script>

<script lang="ts">
export interface DefaultSlotProps {
  imgAttrs: ImgHTMLAttributes
  isLoaded: boolean
  src?: string
}
</script>
