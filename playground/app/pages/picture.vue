<template>
  <div>
    <nuxt-picture
      src="/images/colors.jpg"
      format="avif,webp"
      width="500"
      height="500"
      @load="isLoaded = true"
    />
    <p>Received onLoad event: {{ isLoaded }}</p>
    <picture>
      <NuxtSource
        media="(max-width: 600px)"
        src="/images/everest.jpg"
        width="2000"
        height="3000"
        sizes="375:100vw 600:100vw"
        format="webp"
        type="image/webp"
      />
      <NuxtImg
        src="/images/damavand.jpg"
        width="800"
        alt="Mountain landscape"
      />
    </picture>
  </div>
</template>

<script setup lang="ts">
import { ref } from '#imports'

const isLoaded = ref(false)
</script>
