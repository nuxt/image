<template>
  <div>
    <h1>Strict CSP</h1>
    <nuxt-img
      src="data:image/png;base64,AAAA"
      width="40"
      height="40"
      placeholder
      @load="() => { console.log('CSP image loaded') }"
      @error="() => { console.log('CSP image error') }"
    />
  </div>
</template>

<script setup lang="ts">
import { useHead } from '#imports'

useHead({
  meta: [{
    'http-equiv': 'Content-Security-Policy',
    'content': 'script-src-attr \'none\'',
  }],
})
</script>
