<!-- Pre-run Relic loadout: three slots; tap one to pick from the Relics you own. -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import { RELICS, getRelic, type RelicDef } from '@/games/woodcutter/config/relics'
import { equip, ownsRelic, progress, unequip } from '@/games/woodcutter/progress'

const emit = defineEmits<{ change: [] }>()
const openSlot = ref<number | null>(null)

const slots = computed(() => progress.equippedRelics.map((id) => (id ? getRelic(id) ?? null : null)))
const owned = computed(() => RELICS.filter((r) => ownsRelic(r.id)))
const locked = computed(() => RELICS.filter((r) => !ownsRelic(r.id)))

function toggle(slot: number) {
  openSlot.value = openSlot.value === slot ? null : slot
}

function pick(relic: RelicDef) {
  if (openSlot.value === null) return
  if (equip(openSlot.value, relic.id)) {
    openSlot.value = null
    emit('change')
  }
}

function remove() {
  if (openSlot.value === null) return
  unequip(openSlot.value)
  openSlot.value = null
  emit('change')
}

const howToGet = (r: RelicDef) => (r.source.kind === 'shop' ? `${r.source.priceSoul} Soul` : r.source.hint)
</script>

<template>
  <div class="relics">
    <div class="slots">
      <button
        v-for="(relic, i) in slots"
        :key="i"
        type="button"
        class="slot"
        :class="{ 'is-open': openSlot === i, 'is-empty': !relic }"
        :aria-label="relic ? `Slot ${i + 1}: ${relic.name}` : `Slot ${i + 1}: empty`"
        :aria-expanded="openSlot === i"
        @click="toggle(i)"
      >
        <span class="slot-name">{{ relic ? relic.name : 'Empty' }}</span>
        <span class="slot-desc">{{ relic ? relic.description : 'Tap to equip' }}</span>
      </button>
    </div>

    <div v-if="openSlot !== null" class="list" role="listbox" :aria-label="`Choose a Relic for slot ${openSlot + 1}`">
      <p v-if="owned.length === 0" class="empty">You don't own any Relics yet.</p>
      <button
        v-for="r in owned"
        :key="r.id"
        type="button"
        role="option"
        class="item"
        :aria-selected="progress.equippedRelics[openSlot] === r.id"
        @click="pick(r)"
      >
        <b>{{ r.name }}</b> {{ r.description }}
        <span v-if="progress.equippedRelics.includes(r.id) && progress.equippedRelics[openSlot] !== r.id" class="moved">(moves here)</span>
      </button>
      <button v-if="slots[openSlot]" type="button" class="item item--remove" @click="remove">Remove from slot</button>
      <details v-if="locked.length" class="locked">
        <summary>Locked Relics ({{ locked.length }})</summary>
        <p v-for="r in locked" :key="r.id" class="locked-item">
          <b>{{ r.name }}</b> {{ r.description }} <span>· {{ howToGet(r) }}</span>
        </p>
      </details>
    </div>
  </div>
</template>

<style scoped>
.slots {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.slot {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 64px;
  padding: 6px;
  text-align: left;
  color: var(--text);
  background: var(--surface);
  border: 2px solid var(--primary-shade);
  cursor: pointer;
}
.slot.is-empty {
  border-style: dashed;
  border-color: var(--surface-elevated);
  color: var(--muted);
}
.slot.is-open {
  border-color: var(--secondary);
}
.slot-name {
  font-family: var(--font-pixel);
  font-size: 8px;
  line-height: 1.4;
  color: var(--primary);
}
.is-empty .slot-name {
  color: var(--muted);
}
.slot-desc {
  font-size: 0.65rem;
  line-height: 1.25;
  color: var(--muted);
}
.list {
  margin-top: 6px;
  max-height: min(150px, 18dvh);
  overflow-y: auto;
  display: grid;
  gap: 4px;
}
.item {
  text-align: left;
  font-size: 0.72rem;
  padding: 8px;
  min-height: 40px;
  color: var(--muted);
  background: var(--surface);
  border: 1px solid var(--surface-elevated);
  cursor: pointer;
}
.item b {
  color: var(--text);
}
.item[aria-selected='true'] {
  border-color: var(--primary);
}
.item--remove {
  color: var(--danger);
}
.moved {
  color: var(--secondary);
}
.empty {
  margin: 0;
  font-size: 0.72rem;
  color: var(--muted);
}
.locked {
  font-size: 0.7rem;
  color: var(--muted);
}
.locked summary {
  cursor: pointer;
  padding: 4px 0;
}
.locked-item {
  margin: 2px 0;
}
.locked-item span {
  color: var(--soul);
}
</style>
