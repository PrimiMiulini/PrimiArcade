<!-- Phone navigation: a fixed tab bar within thumb reach. Hidden on wider screens. -->
<script setup lang="ts">
import { navLinks } from '@/app/nav'
import PixelIcon from './PixelIcon.vue'
</script>

<template>
  <nav class="bottom-nav" aria-label="Main">
    <RouterLink v-for="link in navLinks" :key="link.to" :to="link.to" class="tab" exact-active-class="is-active">
      <PixelIcon :name="link.icon" />
      <span class="tab-label">{{ link.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.bottom-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 50;
  display: flex;
  background: var(--surface);
  border-top: 4px solid var(--surface-elevated);
  padding-bottom: env(safe-area-inset-bottom);
}
.tab {
  /* Labels differ a lot in length, so each tab grows from its own width. */
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 60px;
  color: var(--muted);
  text-decoration: none;
}
.tab-label {
  font-family: var(--font-pixel);
  font-size: 8px;
}
.tab.is-active {
  color: var(--primary);
  box-shadow: inset 0 4px 0 var(--primary);
}
@media (min-width: 720px) {
  .bottom-nav {
    display: none;
  }
}
</style>
