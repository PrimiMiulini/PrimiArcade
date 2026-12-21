<!-- Ready-screen loadout: pick a character or Relics before the run starts. -->
<script setup lang="ts">
import { ref } from 'vue'
import CharacterPicker from './CharacterPicker.vue'
import RelicLoadout from './RelicLoadout.vue'

const emit = defineEmits<{ change: [] }>()
const tab = ref<'hero' | 'relics'>('hero')
</script>

<template>
  <div class="panel">
    <div class="tabs" role="tablist">
      <button type="button" role="tab" class="tab" :aria-selected="tab === 'hero'" @click="tab = 'hero'">Hero</button>
      <button type="button" role="tab" class="tab" :aria-selected="tab === 'relics'" @click="tab = 'relics'">Relics</button>
    </div>
    <CharacterPicker v-if="tab === 'hero'" class="body" @change="emit('change')" />
    <RelicLoadout v-else class="body" @change="emit('change')" />
  </div>
</template>

<style scoped>
.panel {
  width: 100%;
  max-width: 360px;
  background: rgba(16, 23, 43, 0.94);
  border: 2px solid var(--surface-elevated);
  text-align: left;
}
.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.tab {
  min-height: 36px;
  font-family: var(--font-pixel);
  font-size: 9px;
  color: var(--muted);
  background: var(--surface);
  border: none;
  border-bottom: 2px solid var(--surface-elevated);
  cursor: pointer;
}
.tab[aria-selected='true'] {
  color: var(--primary);
  background: transparent;
  border-bottom-color: var(--primary);
}
.body {
  padding: 10px;
}
.body:deep(.picker) {
  max-width: none;
  border: none;
  background: transparent;
  padding: 0;
}
</style>
