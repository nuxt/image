<template>
  <source
    v-if="props.src"
    :media="props.media || undefined"
    :type="props.type || undefined"
    :width="normalizedAttrs.width"
    :height="normalizedAttrs.height"
    :sizes="candidates.sizes"
    :srcset="candidates.srcset"
  >
</template>

<script setup lang="ts" generic="Provider extends keyof ConfiguredImageProviders = ProviderDefaults['provider']">
import { computed } from 'vue'
import type { ConfiguredImageProviders, ProviderDefaults } from '@nuxt/image'
import { useImage } from '../composables'
import { useImageProps } from '../utils/props'
import type { BaseImageProps } from '../utils/props'

export interface SourceProps<Provider extends keyof ConfiguredImageProviders> extends Omit<BaseImageProps<Provider>, 'preload' | 'crossorigin' | 'nonce'> {
  src: string
  media?: string
  type?: string
}

const props = defineProps<SourceProps<Provider>>()
const $img = useImage()
const { providerOptions, imageModifiers, normalizedAttrs } = useImageProps(props)
const candidates = computed(() => $img.getSizes(props.src, {
  ...providerOptions.value,
  modifiers: imageModifiers.value,
  sizes: props.sizes,
  densities: props.densities,
}))
</script>
