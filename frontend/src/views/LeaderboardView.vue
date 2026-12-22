<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PixelButton from '@/components/PixelButton.vue'
import { isSignedIn } from '@/app/services/account'
import { apiEnabled } from '@/app/services/api'
import { formatCount } from '@/app/services/format'
import { describeFailure, fetchLeaderboard, type Leaderboard, type LeaderboardEntry } from '@/app/services/scoreboard'
import { games } from '@/games/registry'
import { loadTowerRecords } from '@/games/towerup/records'
import { getCharacter, isCharacterId } from '@/games/woodcutter/config/characters'
import { loadRecords } from '@/games/woodcutter/records'

const enabled = apiEnabled()
const route = useRoute()
const router = useRouter()
/** The game is in the address (?game=woodcutter), so a link can open the right board. */
const game = computed(() => games.find((g) => g.slug === route.query.game) ?? games[0]!)
const board = ref<Leaderboard | null>(null)
const error = ref<string | null>(null)
const loading = ref(false)

async function load() {
  if (!enabled) return
  const { slug } = game.value
  board.value = null
  error.value = null
  loading.value = true
  const res = await fetchLeaderboard(slug, 50)
  // The player may have switched games in the meantime.
  if (slug !== game.value.slug) return
  loading.value = false
  if (res.ok) board.value = res.data
  else error.value = describeFailure(res)
}
watch(game, load, { immediate: true })

const heroName = (id: string | null | undefined) => (id && isCharacterId(id) ? getCharacter(id).name : null)

function details(e: LeaderboardEntry): string {
  const parts = game.value.slug === 'tower-up' ? [e.stage && `World ${e.stage}`] : [heroName(e.characterId), e.stage && `stage ${e.stage}`]
  return parts.filter(Boolean).join(' · ')
}

/** This device's best runs, so there is something to beat even without an account. */
const mine = computed(() => {
  if (game.value.slug === 'tower-up') {
    return loadTowerRecords().topRuns.map((r) => ({ score: r.floors, info: `${r.perfects} Perfects · max combo x${r.maxCombo}`, playedAt: r.playedAt }))
  }
  return loadRecords()
    .recentRuns.map((r) => ({ score: r.score, info: [heroName(r.characterId), `stage ${r.stage}`].filter(Boolean).join(' · '), playedAt: r.playedAt }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
})
const day = (iso: string) => new Date(iso).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })
</script>

<template>
  <section class="page">
    <h1 class="page-title">Leaderboard</h1>
    <div class="tabs" role="group" aria-label="Game">
      <button v-for="g in games" :key="g.slug" type="button" :aria-pressed="g.slug === game.slug" @click="router.replace({ query: { game: g.slug } })">
        {{ g.name }}
      </button>
    </div>

    <h2 class="section-title">Everyone</h2>
    <p v-if="!enabled" class="empty">This build runs without a server, so there is no shared board yet. Your own best runs are below.</p>
    <template v-else>
      <p v-if="loading" class="empty">Loading…</p>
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
              <small>{{ details(e) }}</small>
            </span>
            <span class="score">{{ formatCount(e.score) }}</span>
          </li>
        </ol>
        <p v-if="board.me" class="me">Your rank: #{{ board.me.rank }} with {{ formatCount(board.me.score) }}</p>
        <p v-else-if="!isSignedIn()" class="me"><RouterLink to="/profile">Sign in</RouterLink> to put your scores here.</p>
      </template>
    </template>

    <h2 class="section-title">Your best on this device</h2>
    <p v-if="mine.length === 0" class="empty">No runs yet.</p>
    <ol v-else class="board">
      <li v-for="(r, i) in mine" :key="r.playedAt" :class="{ top: i < 3 }">
        <span class="rank">#{{ i + 1 }}</span>
        <span class="name">
          {{ day(r.playedAt) }}
          <small>{{ r.info }}</small>
        </span>
        <span class="score">{{ formatCount(r.score) }}</span>
      </li>
    </ol>
    <PixelButton class="play" :to="game.route">Play {{ game.name }}</PixelButton>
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
  margin: 0 0 16px;
}
.section-title {
  margin: 28px 0 10px;
  font-family: var(--font-pixel);
  font-size: 13px;
  font-weight: 400;
}
.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.tabs button {
  min-height: 48px;
  font-family: var(--font-pixel);
  font-size: 11px;
  color: var(--muted);
  background: var(--surface);
  border: 2px solid var(--surface-elevated);
  cursor: pointer;
}
.tabs button[aria-pressed='true'] {
  color: var(--primary);
  border-color: var(--primary);
}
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
  margin: 0 0 12px;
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
  font-size: 0.8rem;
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
