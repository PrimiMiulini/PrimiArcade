<script setup lang="ts">
import PixelButton from '@/components/PixelButton.vue'
</script>

<template>
  <section class="nf">
    <h1>GAME OVER</h1>
    <p>This page doesn't exist.</p>
    <PixelButton to="/">Back to arcade</PixelButton>
  </section>
</template>

<style scoped>
.nf {
  text-align: center;
  padding: 48px 0;
}
h1 {
  font-family: var(--font-pixel);
  color: var(--danger);
  font-size: 28px;
}
p {
  color: var(--muted);
  margin-bottom: 24px;
}
</style>
