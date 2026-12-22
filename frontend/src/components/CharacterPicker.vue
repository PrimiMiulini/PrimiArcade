<!-- Pre-run character choice: portraits in a row, details of the highlighted one below. -->
<script setup lang="ts">
import { computed, ref } from 'vue'
import CharacterPortrait from './CharacterPortrait.vue'
import { CHARACTERS, getCharacter, type CharacterId } from '@/games/woodcutter/config/characters'
import { describeEffect } from '@/games/woodcutter/core/effects'
import { masteryLevel, nextMasteryAt } from '@/games/woodcutter/core/economy'
import { activeCharacterId, ownsCharacter, progress, selectCharacter } from '@/games/woodcutter/progress'

const emit = defineEmits<{ change: [id: CharacterId] }>()

const viewing = ref<CharacterId>(activeCharacterId())
const selected = ref<CharacterId>(activeCharacterId())
const char = computed(() => getCharacter(viewing.value))
const owned = computed(() => ownsCharacter(viewing.value))

function pick(id: CharacterId) {
  viewing.value = id
  if (id !== selected.value && selectCharacter(id)) {
    selected.value = id
    emit('change', id)
  }
}

const effects = (list: readonly Parameters<typeof describeEffect>[0][]) => list.map(describeEffect).join(', ')
</script>

<template>
  <div class="picker">
    <div class="row" role="radiogroup" aria-label="Character">
      <button
        v-for="c in CHARACTERS"
        :key="c.id"
        type="button"
        role="radio"
        class="slot"
        :class="{ 'is-selected': selected === c.id, 'is-viewing': viewing === c.id, 'is-locked': !ownsCharacter(c.id) }"
        :aria-checked="selected === c.id"
        :aria-label="ownsCharacter(c.id) ? c.name : `${c.name}, locked`"
        @click="pick(c.id)"
      >
        <CharacterPortrait :id="c.id" :size="30" />
        <span v-if="!ownsCharacter(c.id)" class="lock" aria-hidden="true">🔒</span>
      </button>
    </div>
    <div class="info">
      <p class="name">
        {{ char.name }} <span class="role">{{ char.role }}</span>
      </p>
      <ul class="skills">
        <li><b>Passive · {{ char.passive.name }}</b> {{ char.passive.description }}</li>
        <li><b>Active · {{ char.active.name }}</b> {{ effects(char.active.effects) }} ({{ char.active.cooldownMs / 1000 }}s cooldown)</li>
        <li><b>Ultimate · {{ char.ultimate.name }}</b> {{ effects(char.ultimate.effects) }} (charges in {{ char.ultimate.chargeChops }} chops)</li>
      </ul>
      <p v-if="!owned" class="locked-note">Locked · <RouterLink to="/woodcutter/shop">buy in the Shop</RouterLink> for {{ char.priceSoul }} Soul</p>
      <p v-else class="mastery">Mastery level {{ masteryLevel(progress.mastery[char.id] ?? 0) }}<template v-if="nextMasteryAt(progress.mastery[char.id] ?? 0) !== null"> · {{ progress.mastery[char.id] ?? 0 }}/{{ nextMasteryAt(progress.mastery[char.id] ?? 0) }} chops</template></p>
    </div>
  </div>
</template>

<style scoped>
.picker {
  width: 100%;
  max-width: 360px;
  background: rgba(16, 23, 43, 0.92);
  border: 2px solid var(--surface-elevated);
  padding: 10px;
  text-align: left;
}
.row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 6px;
}
.slot {
  position: relative;
  display: grid;
  place-items: center;
  height: 48px;
  background: var(--surface);
  border: 2px solid var(--surface-elevated);
  cursor: pointer;
  padding: 0;
}
.slot.is-locked :deep(svg) {
  filter: grayscale(1) brightness(0.5);
}
.slot.is-viewing {
  border-color: var(--secondary);
}
.slot.is-selected {
  border-color: var(--primary);
  box-shadow: inset 0 -4px 0 var(--primary);
}
.lock {
  position: absolute;
  right: 1px;
  bottom: 0;
  font-size: 10px;
}
.info {
  margin-top: 8px;
}
.name {
  margin: 0 0 4px;
  font-family: var(--font-pixel);
  font-size: 11px;
  color: var(--primary);
}
.role {
  font-family: var(--font-body);
  font-size: 0.7rem;
  color: var(--muted);
  margin-left: 6px;
}
.skills {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 3px;
  font-size: 0.72rem;
  line-height: 1.35;
}
.skills b {
  color: var(--secondary);
  font-weight: 600;
}
.mastery {
  margin: 6px 0 0;
  font-size: 0.7rem;
  color: var(--muted);
}
.locked-note a {
  color: var(--soul);
}
.locked-note {
  margin: 6px 0 0;
  font-size: 0.72rem;
  color: var(--soul);
}
</style>
