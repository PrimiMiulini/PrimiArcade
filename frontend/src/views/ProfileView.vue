<script setup lang="ts">
import { ref } from 'vue'
import AccountPanel from '@/components/AccountPanel.vue'
import { apiEnabled } from '@/app/services/api'
import { isSignedIn } from '@/app/services/account'
import PixelButton from '@/components/PixelButton.vue'
import StatTile from '@/components/StatTile.vue'
import { formatCount, formatDuration } from '@/app/services/format'
import { NAME_MAX_LENGTH, playerLabel, profile, sanitizeName } from '@/app/services/profile'
import { loadRecords } from '@/games/woodcutter/records'
import { loadTowerRecords } from '@/games/towerup/records'
import WalletBar from '@/components/WalletBar.vue'
import { ACHIEVEMENTS } from '@/games/woodcutter/config/achievements'
import { CHARACTERS } from '@/games/woodcutter/config/characters'
import { RELICS } from '@/games/woodcutter/config/relics'
import { progress } from '@/games/woodcutter/progress'

const records = ref(loadRecords())
const tower = loadTowerRecords()
const online = apiEnabled()
const nameDraft = ref(profile.displayName)
const saved = ref(false)

function saveName() {
  const clean = sanitizeName(nameDraft.value)
  profile.displayName = clean
  nameDraft.value = clean
  saved.value = true
}
</script>

<template>
  <section class="page">
    <h1 class="page-title">Profile</h1>

    <div class="card">
      <div class="player">
        <div class="avatar" aria-hidden="true">{{ playerLabel().charAt(0).toUpperCase() }}</div>
        <div>
          <div class="player-name">{{ playerLabel() }}</div>
          <div class="player-kind">{{ online && isSignedIn() ? 'Signed in · progress saved on this device, scores verified online' : 'Guest player · progress saved on this device' }}</div>
        </div>
      </div>

      <!-- Signed in, the account name is used everywhere, so this device-only name would do nothing. -->
      <form v-if="!isSignedIn()" class="name-form" @submit.prevent="saveName">
        <label for="display-name">Display name</label>
        <div class="name-row">
          <input
            id="display-name"
            v-model="nameDraft"
            type="text"
            :maxlength="NAME_MAX_LENGTH"
            placeholder="Guest"
            autocomplete="nickname"
            @input="saved = false"
          />
          <PixelButton type="submit" variant="secondary">Save</PixelButton>
        </div>
        <p class="hint" aria-live="polite">
          <template v-if="saved">Saved.</template>
          <template v-else>Up to {{ NAME_MAX_LENGTH }} characters. Leave empty to show "Guest".</template>
        </p>
      </form>
    </div>

    <h2 class="section-title">Online</h2>
    <AccountPanel v-if="online" @restored="records = loadRecords()" />
    <p v-else class="empty">Online features (accounts, leaderboard, cloud save) aren't set up in this build. Everything is saved on this device.</p>

    <h2 class="section-title">Woodcutter stats</h2>
    <p v-if="records.totalRuns === 0" class="empty">No runs yet. Play a round of Woodcutter and your stats will show up here.</p>
    <div class="stats">
      <StatTile label="Personal best" :value="formatCount(records.personalBest)" accent />
      <StatTile label="Total runs" :value="formatCount(records.totalRuns)" />
      <StatTile label="Total chops" :value="formatCount(records.totalChops)" />
      <StatTile label="Play time" :value="formatDuration(records.totalPlaytimeMs)" />
    </div>

    <h2 class="section-title">Tower Up stats</h2>
    <p v-if="tower.totalRuns === 0" class="empty">No runs yet. Build a tower and your stats will show up here.</p>
    <div class="stats">
      <StatTile label="Highest floor" :value="formatCount(tower.bestFloors)" accent />
      <StatTile label="Best combo" :value="`x${formatCount(tower.bestCombo)}`" />
      <StatTile label="Total runs" :value="formatCount(tower.totalRuns)" />
      <StatTile label="Floors built" :value="formatCount(tower.totalFloors)" />
      <StatTile label="Play time" :value="formatDuration(tower.totalPlaytimeMs)" />
    </div>

    <h2 class="section-title">Collection</h2>
    <WalletBar />
    <div class="stats collection">
      <StatTile label="Characters" :value="`${progress.ownedCharacters.length}/${CHARACTERS.length}`" />
      <StatTile label="Relics" :value="`${progress.ownedRelics.length}/${RELICS.length}`" />
      <StatTile label="Achievements" :value="`${Object.keys(progress.achievements).length}/${ACHIEVEMENTS.length}`" />
    </div>
    <p class="hint"><RouterLink to="/woodcutter/codex">Open the Codex</RouterLink> for details and your run Chronicle.</p>
  </section>
</template>

<style scoped>
.page {
  max-width: 720px;
  margin: 0 auto;
}
.page-title {
  font-family: var(--font-pixel);
  font-size: 20px;
  color: var(--primary);
  margin: 0 0 24px;
}
.card {
  background: var(--surface);
  border: 4px solid var(--surface-elevated);
  padding: 20px;
}
.player {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}
.avatar {
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  background: var(--secondary);
  color: var(--bg);
  font-family: var(--font-pixel);
  font-size: 20px;
  box-shadow: inset -4px -4px 0 var(--secondary-shade);
  flex-shrink: 0;
}
.player-name {
  font-family: var(--font-pixel);
  font-size: 14px;
  overflow-wrap: anywhere;
}
.player-kind {
  color: var(--muted);
  font-size: 0.85rem;
  margin-top: 6px;
}
.name-form label {
  display: block;
  font-size: 0.85rem;
  margin-bottom: 8px;
}
.name-row {
  display: flex;
  gap: 8px;
}
.name-row input {
  flex: 1;
  min-width: 0;
}
.hint {
  font-size: 0.8rem;
  color: var(--muted);
  margin: 8px 0 0;
}
.section-title {
  font-family: var(--font-pixel);
  font-size: 12px;
  margin: 32px 0 16px;
}
.empty {
  color: var(--muted);
  margin: 0 0 16px;
}
.collection {
  margin-top: 12px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}
</style>
