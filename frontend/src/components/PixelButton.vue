<script setup lang="ts">
withDefaults(defineProps<{ to?: string; variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; type?: 'button' | 'submit' }>(), {
  variant: 'primary',
  type: 'button',
})
</script>

<template>
  <RouterLink v-if="to" :to="to" class="pixel-btn" :class="`pixel-btn--${variant}`"><slot /></RouterLink>
  <button v-else :type="type" class="pixel-btn" :class="`pixel-btn--${variant}`"><slot /></button>
</template>

<style scoped>
.pixel-btn {
  --btn-bg: var(--primary);
  --btn-fg: var(--bg);
  --btn-shade: var(--primary-shade);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 48px;
  padding: 0 20px;
  font-family: var(--font-pixel);
  font-size: 12px;
  text-decoration: none;
  text-transform: uppercase;
  color: var(--btn-fg);
  background: var(--btn-bg);
  border: none;
  cursor: pointer;
  box-shadow:
    inset -4px -4px 0 var(--btn-shade),
    0 4px 0 #000;
  transition: transform 60ms steps(2);
}
.pixel-btn:hover {
  filter: brightness(1.08);
}
.pixel-btn:active {
  transform: translateY(4px);
  box-shadow: inset -4px -4px 0 var(--btn-shade);
}
.pixel-btn--secondary {
  --btn-bg: var(--secondary);
  --btn-shade: var(--secondary-shade);
}
.pixel-btn--danger {
  --btn-bg: var(--danger);
  --btn-shade: var(--danger-shade);
}
.pixel-btn--ghost {
  --btn-bg: var(--surface-elevated);
  --btn-fg: var(--text);
  --btn-shade: var(--shade);
}
</style>
