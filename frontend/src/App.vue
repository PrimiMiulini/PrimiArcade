<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ArcadeHeader from '@/components/ArcadeHeader.vue'
import BottomNav from '@/components/BottomNav.vue'

const route = useRoute()
// Game routes take the whole phone screen: no header, tab bar or footer.
const fullscreen = computed(() => route.meta.fullscreen === true)
</script>

<template>
  <div class="app" :class="{ 'is-fullscreen': fullscreen }">
    <ArcadeHeader class="chrome" />
    <main class="app-main">
      <RouterView />
    </main>
    <footer class="app-footer chrome">PRIMI ARCADE · One More Run. One More Record.</footer>
    <BottomNav class="chrome" />
  </div>
  <div class="crt-overlay" aria-hidden="true"></div>
</template>

<style scoped>
.app {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}
.app-main {
  flex: 1;
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  padding: 24px 16px 48px;
}
.app-footer {
  text-align: center;
  color: var(--muted);
  font-size: 0.8rem;
  padding: 16px;
  border-top: 2px solid var(--surface);
}
@media (max-width: 719px) {
  .app-main {
    padding: 16px 16px 24px;
  }
  .app-footer {
    display: none;
  }
  /* room for the fixed tab bar */
  .app:not(.is-fullscreen) {
    padding-bottom: calc(64px + env(safe-area-inset-bottom));
  }
  .is-fullscreen .chrome {
    display: none;
  }
  .is-fullscreen .app-main {
    padding: 0;
    display: flex;
    flex-direction: column;
  }
}
</style>
