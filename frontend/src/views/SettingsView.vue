<script setup lang="ts">
import { ref } from 'vue'
import PixelButton from '@/components/PixelButton.vue'
import { resetSettings, settings } from '@/app/services/settings'
import { resetProgress } from '@/games/woodcutter/progress'
import { resetRecords } from '@/games/woodcutter/records'
import { resetTowerRecords } from '@/games/towerup/records'

const confirmingReset = ref(false)
const resetDone = ref(false)

function resetGameData() {
  resetRecords()
  resetTowerRecords()
  resetProgress()
  confirmingReset.value = false
  resetDone.value = true
}
</script>

<template>
  <section class="page">
    <h1 class="page-title">Settings</h1>
    <p class="intro">Changes save automatically on this device.</p>

    <fieldset class="group">
      <legend>Audio</legend>
      <div class="row">
        <label for="music-volume">Music volume</label>
        <input id="music-volume" v-model.number="settings.musicVolume" type="range" min="0" max="100" step="5" :disabled="settings.muted" />
        <output for="music-volume" class="value">{{ settings.musicVolume }}%</output>
      </div>
      <div class="row">
        <label for="sfx-volume">Sound effects volume</label>
        <input id="sfx-volume" v-model.number="settings.sfxVolume" type="range" min="0" max="100" step="5" :disabled="settings.muted" />
        <output for="sfx-volume" class="value">{{ settings.sfxVolume }}%</output>
      </div>
      <label class="toggle">
        <input v-model="settings.muted" type="checkbox" />
        <span>Mute all sound</span>
      </label>
      <p class="note">Music and sound effects play during a run.</p>
    </fieldset>

    <fieldset class="group">
      <legend>Visuals</legend>
      <label class="toggle">
        <input v-model="settings.crtEffects" type="checkbox" />
        <span>CRT scanlines</span>
      </label>
      <label class="toggle">
        <input v-model="settings.reducedMotion" type="checkbox" />
        <span>Reduce motion (less shake and flashing)</span>
      </label>
    </fieldset>

    <PixelButton variant="ghost" @click="resetSettings">Restore default settings</PixelButton>

    <fieldset class="group danger-zone">
      <legend>Game data</legend>
      <p class="note">Your records, Gold, Soul, characters, Relics, achievements and mastery are saved in this browser.</p>
      <template v-if="!confirmingReset">
        <PixelButton variant="danger" @click="(confirmingReset = true), (resetDone = false)">Reset game progress…</PixelButton>
        <p v-if="resetDone" class="note" role="status">Game progress was reset.</p>
      </template>
      <div v-else class="confirm" role="alertdialog" aria-label="Confirm reset">
        <p>This deletes the records and progress of every game on this device. It can't be undone.</p>
        <div class="confirm-actions">
          <PixelButton variant="danger" @click="resetGameData">Yes, reset everything</PixelButton>
          <PixelButton variant="ghost" @click="confirmingReset = false">Cancel</PixelButton>
        </div>
      </div>
    </fieldset>
  </section>
</template>

<style scoped>
.page {
  max-width: 640px;
  margin: 0 auto;
}
.page-title {
  font-family: var(--font-pixel);
  font-size: 20px;
  color: var(--primary);
  margin: 0 0 12px;
}
.intro {
  color: var(--muted);
  margin: 0 0 24px;
}
.group {
  background: var(--surface);
  border: 4px solid var(--surface-elevated);
  padding: 16px 20px 20px;
  margin: 0 0 24px;
  display: grid;
  gap: 16px;
}
legend {
  font-family: var(--font-pixel);
  font-size: 11px;
  color: var(--secondary);
  padding: 0 8px;
}
.row {
  display: grid;
  grid-template-columns: 1fr minmax(120px, 2fr) 48px;
  align-items: center;
  gap: 12px;
}
.value {
  font-family: var(--font-pixel);
  font-size: 10px;
  text-align: right;
}
.toggle {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 32px;
  cursor: pointer;
}
.danger-zone {
  margin-top: 32px;
  border-color: rgba(224, 71, 91, 0.5);
}
.danger-zone legend {
  color: var(--danger);
}
.confirm p {
  margin: 0 0 12px;
}
.confirm-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.note {
  font-size: 0.8rem;
  color: var(--muted);
  margin: 0;
}
@media (max-width: 520px) {
  .row {
    grid-template-columns: 1fr 48px;
  }
  .row input {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}
</style>
