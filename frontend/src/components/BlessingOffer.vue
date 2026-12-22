<!-- The Blessing choice shown every few chops: three cards and a free reroll. -->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { OfferCard } from '@/games/woodcutter/host'

const props = defineProps<{ cards: OfferCard[]; rerollsLeft: number; note?: string }>()
const emit = defineEmits<{ choose: [id: string]; reroll: [] }>()

/** Ignore taps for a moment so a chop that was already on its way can't pick a card by accident. */
const armed = ref(false)
const ARM_DELAY_MS = 350
onMounted(() => window.setTimeout(() => (armed.value = true), ARM_DELAY_MS))

function choose(id: string) {
  if (armed.value) emit('choose', id)
}
function reroll() {
  if (armed.value && props.rerollsLeft > 0) emit('reroll')
}
</script>

<template>
  <div class="offer" role="dialog" aria-label="Choose a Blessing">
    <p class="title">Choose a Blessing</p>
    <p class="sub">{{ note ?? 'The clock is paused.' }}</p>
    <ol class="cards">
      <li v-for="(card, i) in cards" :key="card.id">
        <button type="button" class="card" :class="`card--${card.rarity}`" :disabled="!armed" @click="choose(card.id)">
          <span class="rarity">{{ card.rarity }}</span>
          <span class="name">{{ card.name }}</span>
          <span class="desc">{{ card.description }}</span>
          <span v-if="card.maxStacks > 1" class="stacks">{{ card.stacks }}/{{ card.maxStacks }}</span>
          <kbd class="key pointer-only">{{ i + 1 }}</kbd>
        </button>
      </li>
    </ol>
    <button type="button" class="reroll" :disabled="!armed || rerollsLeft <= 0" @click="reroll">
      ↻ Reroll all <span>({{ rerollsLeft > 0 ? `${rerollsLeft} free` : 'used' }})</span>
      <kbd class="pointer-only">R</kbd>
    </button>
  </div>
</template>

<style scoped>
.offer {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  padding: 12px;
  background: rgba(10, 14, 28, 0.9);
  text-align: center;
}
.title {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 14px;
  color: var(--primary);
}
.sub {
  margin: 0;
  font-size: 0.75rem;
  color: var(--muted);
}
.cards {
  list-style: none;
  margin: 4px 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.card {
  font-family: var(--font-body);
  --rc: var(--muted);
  position: relative;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 2px 8px;
  width: 100%;
  min-height: 64px;
  padding: 10px 12px;
  text-align: left;
  color: var(--text);
  background: var(--surface);
  border: 3px solid var(--rc);
  box-shadow: inset 6px 0 0 var(--rc);
  cursor: pointer;
}
.card:disabled {
  opacity: 0.7;
}
.card--rare {
  --rc: #5aa9ff;
}
.card--epic {
  --rc: var(--soul);
}
.card--legendary {
  --rc: var(--primary);
  background: linear-gradient(135deg, var(--surface), #3a2f14);
}
.rarity {
  grid-column: 1 / -1;
  font-size: 0.6rem;
  text-transform: uppercase;
  letter-spacing: 2px;
  color: var(--rc);
}
.name {
  font-family: var(--font-pixel);
  font-size: 10px;
  line-height: 1.4;
}
.desc {
  grid-column: 1;
  font-size: 0.78rem;
  color: var(--muted);
}
.stacks {
  grid-column: 2;
  grid-row: 2;
  font-family: var(--font-pixel);
  font-size: 8px;
  color: var(--muted);
}
.key {
  position: absolute;
  right: 8px;
  top: 8px;
}
.reroll {
  align-self: center;
  min-height: 44px;
  padding: 0 16px;
  font-family: var(--font-pixel);
  font-size: 10px;
  color: var(--text);
  background: var(--surface-elevated);
  border: none;
  box-shadow: inset -3px -3px 0 var(--shade);
  cursor: pointer;
}
.reroll span {
  font-family: var(--font-body);
  font-size: 0.75rem;
  color: var(--muted);
}
.reroll:disabled {
  opacity: 0.45;
  cursor: default;
}
</style>
