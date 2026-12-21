<!-- Tiny 8x8 pixel icons for navigation, drawn as SVG rects. -->
<script setup lang="ts">
import type { NavIcon } from '@/app/nav'
defineProps<{ name: NavIcon }>()
</script>

<template>
  <svg class="icon" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true" fill="currentColor">
    <template v-if="name === 'arcade'">
      <rect x="1" y="0" width="6" height="1" /><rect x="0" y="1" width="8" height="4" /><rect x="1" y="5" width="6" height="1" />
      <rect x="1" y="6" width="2" height="2" /><rect x="5" y="6" width="2" height="2" />
      <rect x="2" y="2" width="1" height="2" fill="var(--bg)" /><rect x="5" y="2" width="1" height="2" fill="var(--bg)" />
    </template>
    <template v-else-if="name === 'shop'">
      <rect x="1" y="0" width="6" height="2" /><rect x="0" y="2" width="8" height="1" /><rect x="1" y="3" width="6" height="5" />
      <rect x="3" y="5" width="2" height="3" fill="var(--bg)" />
    </template>
    <template v-else-if="name === 'codex'">
      <rect x="1" y="0" width="6" height="8" /><rect x="0" y="1" width="1" height="7" />
      <rect x="3" y="2" width="3" height="1" fill="var(--bg)" /><rect x="3" y="4" width="3" height="1" fill="var(--bg)" />
    </template>
    <template v-else-if="name === 'profile'">
      <rect x="2" y="0" width="4" height="4" /><rect x="1" y="5" width="6" height="3" /><rect x="0" y="6" width="8" height="2" />
    </template>
    <template v-else>
      <rect x="3" y="0" width="2" height="8" /><rect x="0" y="3" width="8" height="2" />
      <rect x="1" y="1" width="6" height="6" /><rect x="3" y="3" width="2" height="2" fill="var(--bg)" />
    </template>
  </svg>
</template>

<style scoped>
.icon {
  width: 20px;
  height: 20px;
  display: block;
}
</style>
