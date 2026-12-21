<script setup lang="ts">
import { navLinks } from '@/app/nav'
</script>

<template>
  <header class="header">
    <div class="header-inner">
      <RouterLink to="/" class="brand" aria-label="PRIMI ARCADE home">
        <span class="brand-mark" aria-hidden="true">P</span>
        <span class="brand-name">PRIMI<span class="brand-accent">ARCADE</span></span>
      </RouterLink>
      <!-- Desktop navigation. On phones the BottomNav takes over. -->
      <nav aria-label="Main" class="top-nav">
        <ul class="nav">
          <li v-for="link in navLinks" :key="link.to">
            <RouterLink :to="link.to" class="nav-link" exact-active-class="is-active">{{ link.label }}</RouterLink>
          </li>
        </ul>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.header {
  background: var(--surface);
  border-bottom: 4px solid var(--bg);
  box-shadow: 0 4px 0 var(--surface-elevated);
  padding-top: env(safe-area-inset-top);
}
.header-inner {
  max-width: 1040px;
  margin: 0 auto;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--text);
}
.brand-mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  background: var(--primary);
  color: var(--bg);
  font-family: var(--font-pixel);
  font-size: 14px;
  box-shadow: inset -4px -4px 0 var(--primary-shade);
}
.brand-name {
  font-family: var(--font-pixel);
  font-size: 14px;
  letter-spacing: 1px;
}
.brand-accent {
  color: var(--primary);
  margin-left: 6px;
}
.nav {
  display: flex;
  gap: 4px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.nav-link {
  display: block;
  padding: 10px 12px;
  font-family: var(--font-pixel);
  font-size: 10px;
  color: var(--muted);
  text-decoration: none;
  border: 2px solid transparent;
}
.nav-link:hover {
  color: var(--text);
}
.nav-link.is-active {
  color: var(--primary);
  border-color: var(--primary);
}
@media (max-width: 719px) {
  .top-nav {
    display: none;
  }
  .header-inner {
    padding: 10px 16px;
  }
  .brand-mark {
    width: 28px;
    height: 28px;
    font-size: 12px;
  }
  .brand-name {
    font-size: 12px;
  }
}
</style>
