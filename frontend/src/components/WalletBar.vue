<!-- Gold and Soul balances. -->
<script setup lang="ts">
import { formatCount } from '@/app/services/format'
import { progress } from '@/games/woodcutter/progress'
</script>

<template>
  <div class="wallet" aria-label="Currencies">
    <span class="coin coin--gold" title="Gold"><i aria-hidden="true"></i>{{ formatCount(progress.gold) }} <small>Gold</small></span>
    <span class="coin coin--soul" title="Soul"><i aria-hidden="true"></i>{{ formatCount(progress.soul) }} <small>Soul</small></span>
  </div>
</template>

<style scoped>
.wallet {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.coin {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background: var(--surface);
  border: 2px solid var(--surface-elevated);
  font-family: var(--font-pixel);
  font-size: 11px;
}
.coin small {
  font-family: var(--font-body);
  font-size: 0.7rem;
  color: var(--muted);
}
.coin i {
  width: 10px;
  height: 10px;
  display: inline-block;
}
.coin--gold {
  color: var(--primary);
}
.coin--gold i {
  background: var(--primary);
  box-shadow: inset -2px -2px 0 var(--primary-shade);
}
.coin--soul {
  color: var(--soul);
}
.coin--soul i {
  background: var(--soul);
  transform: rotate(45deg) scale(0.8);
  box-shadow: inset -2px -2px 0 var(--soul-shade);
}
</style>
