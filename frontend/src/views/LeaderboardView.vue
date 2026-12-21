<script setup lang="ts">
import { onMounted, ref } from 'vue'
import PixelButton from '@/components/PixelButton.vue'
import { isSignedIn } from '@/app/services/account'
import { apiEnabled } from '@/app/services/api'
import { formatCount } from '@/app/services/format'
import { getCharacter, isCharacterId } from '@/games/woodcutter/config/characters'
import { describeFailure, fetchLeaderboard, type Leaderboard } from '@/games/woodcutter/online'

const enabled = apiEnabled()
const board = ref<Leaderboard | null>(null)
const error = ref<string | null>(null)
const loading = ref(false)

async function load() {
  if (!enabled) return
  loading.value = true
  error.value = null
  const res = await fetchLeaderboard(50)
  loading.value = false
  if (res.ok) board.value = res.data
  else error.value = describeFailure(res)
}

onMounted(load)

function heroName(id: string | null) {
  return id && isCharacterId(id) ? getCharacter(id).name : '-'
}
</script>

<template>
  <section class="page">
    <h1 class="page-title">Leaderboard</h1>
    <p class="intro">Woodcutter · best verified score per player.</p>

    <p v-if="!enabled" class="empty">Online features aren't set up in this build, so there is no shared leaderboard. Your best score is on your Profile.</p>
    <template v-else>
      <p v-if="loading && !board" class="empty">Loading…</p>
      <div v-if="error" class="error-box">
        <p>{{ error }}</p>
        <PixelButton variant="ghost" @click="load">Try again</PixelButton>
      </div>
      <template v-if="board">
        <p v-if="board.entries.length === 0" class="empty">No scores yet. Be the first!</p>
        <ol v-else class="board">
          <li v-for="e in board.entries" :key="e.username" :class="{ top: e.rank <= 3 }">
            <span class="rank">#{{ e.rank }}</span>
            <span class="name">
              {{ e.displayName }}
              <small>{{ heroName(e.characterId) }}<template v-if="e.stage"> · stage {{ e.stage }}</template></small>
            </span>
            <span class="score">{{ formatCount(e.score) }}</span>
          </li>
        </ol>
        <p v-if="board.me" class="me">Your rank: #{{ board.me.rank }} with {{ formatCount(board.me.score) }}</p>
        <p v-else-if="!isSignedIn()" class="me"><RouterLink to="/profile">Sign in</RouterLink> to put your scores here.</p>
      </template>
    </template>
    <PixelButton class="play" to="/play/woodcutter">Play Woodcutter</PixelButton>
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
  margin: 0 0 8px;
}
.intro,
.empty,
.me {
  color: var(--muted);
  font-size: 0.85rem;
}
.me a {
  color: var(--secondary);
}
.board {
  list-style: none;
  margin: 16px 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.board li {
  display: grid;
  grid-template-columns: 48px 1fr auto;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--surface);
  border: 2px solid var(--surface-elevated);
}
.board li.top {
  border-color: var(--primary-shade);
}
.rank {
  font-family: var(--font-pixel);
  font-size: 11px;
  color: var(--primary);
}
.name {
  overflow-wrap: anywhere;
}
.name small {
  display: block;
  color: var(--muted);
  font-size: 0.75rem;
}
.score {
  font-family: var(--font-pixel);
  font-size: 12px;
}
.error-box {
  color: var(--danger);
  margin: 16px 0;
}
.play {
  margin-top: 16px;
}
</style>
