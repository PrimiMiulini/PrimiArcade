<script setup lang="ts">
defineProps<{ label: string; value: string | number; accent?: boolean }>()
</script>

<template>
  <div class="stat">
    <div class="stat-label">{{ label }}</div>
    <div class="stat-value" :class="{ 'is-accent': accent }">{{ value }}</div>
  </div>
</template>

<style scoped>
.stat {
  background: var(--bg);
  border: 2px solid var(--surface-elevated);
  padding: 12px;
  min-width: 0;
}
.stat-label {
  font-size: 0.75rem;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 1px;
}
.stat-value {
  margin-top: 6px;
  font-family: var(--font-pixel);
  font-size: 16px;
  color: var(--text);
  overflow-wrap: anywhere;
}
.stat-value.is-accent {
  color: var(--primary);
}
</style>
