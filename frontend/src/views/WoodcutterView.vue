<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import BlessingOffer from '@/components/BlessingOffer.vue'
import LoadoutPanel from '@/components/LoadoutPanel.vue'
import PixelButton from '@/components/PixelButton.vue'
import { formatCount, formatDuration } from '@/app/services/format'
import { isMusicPlaying } from '@/app/services/music'
import { settings } from '@/app/services/settings'
import { woodcutter } from '@/games/registry'
import type { Side } from '@/games/woodcutter/core/branches'
import { type RunOutcome, type RunSnapshot, WoodcutterHost } from '@/games/woodcutter/host'
import { loadRecords } from '@/games/woodcutter/records'
import { getCharacter } from '@/games/woodcutter/config/characters'
import { formatCount as fmt } from '@/app/services/format'
import type { SubmitStatus } from '@/app/services/scoreboard'
import { prepareOnlineRun, submitRun } from '@/games/woodcutter/online'

const router = useRouter()
const stageEl = ref<HTMLDivElement | null>(null)
const snapshot = shallowRef<RunSnapshot | null>(null)
const outcome = shallowRef<RunOutcome | null>(null)
const best = ref(loadRecords().personalBest)
const banner = ref<string | null>(null)
const pressed = ref<Side | null>(null)
let host: WoodcutterHost | null = null
let bannerTimer: number | undefined
/** Blocks retry for a moment after death so a late chop tap doesn't skip the results. */
let overAt = 0
const RETRY_LOCK_MS = 450

const phase = computed(() => snapshot.value?.phase ?? 'ready')
const timePct = computed(() => {
  const s = snapshot.value
  return s ? Math.max(0, Math.min(100, (s.timeLeft / s.maxTime) * 100)) : 100
})
const timeLow = computed(() => timePct.value < 25)
/** What happened to the last run's score online (nothing to show for offline builds). */
const online = ref<SubmitStatus>({ kind: 'off' })
const blessingCount = computed(() => (snapshot.value?.blessings ?? []).reduce((n, b) => n + b.stacks, 0))

onMounted(() => {
  if (!stageEl.value) return
  host = new WoodcutterHost(stageEl.value, {
    onUpdate: (s) => (snapshot.value = s),
    onStageChange: (n, name) => showBanner(`Stage ${n} · ${name}`),
    onSkill: (name) => showBanner(name),
    onMilestone: (score, gold, soul) => showBanner(`Score ${fmt(score)}! +${gold} Gold${soul ? ` +${soul} Soul` : ''}`),
    onGameOver: (o) => {
      overAt = performance.now()
      outcome.value = o
      best.value = Math.max(best.value, o.summary.score)
      sendScore(o)
    },
    reducedMotion: () => settings.reducedMotion,
  })
  // Dev server only: lets browser tests read the run. Not included in production builds.
  if (import.meta.env.DEV) Object.assign(window, { __woodcutter: host, __music: { isMusicPlaying } })
  window.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onVisibility)
  prepareOnlineRun()
})

function sendScore(o: RunOutcome) {
  const request = submitRun(o.summary, o.characterId)
  // submitRun takes the current ticket right away, so the next run's ticket can be asked for now.
  prepareOnlineRun()
  online.value = { kind: 'pending' }
  void request.then((status) => {
    if (outcome.value === o) online.value = status
  })
}

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', onVisibility)
  window.clearTimeout(bannerTimer)
  window.clearTimeout(keyPressTimer)
  host?.destroy()
  host = null
})

function showBanner(text: string) {
  banner.value = text
  window.clearTimeout(bannerTimer)
  bannerTimer = window.setTimeout(() => (banner.value = null), 1400)
}

function chop(side: Side) {
  if (!host || phase.value === 'over' || phase.value === 'paused' || phase.value === 'choosing') return
  pressed.value = side
  host.chop(side)
}

function characterName(id: string) {
  return getCharacter(id).name
}

function useActive() {
  if (phase.value === 'playing') host?.useActive()
}

function useUltimate() {
  if (phase.value === 'playing') host?.useUltimate()
}

/** The loadout changed on the ready screen: rebuild the waiting run with it. */
function onLoadoutChange() {
  if (phase.value === 'ready') host?.restart()
}

function release() {
  pressed.value = null
}

function retry() {
  if (!host || performance.now() - overAt < RETRY_LOCK_MS) return
  outcome.value = null
  host.restart()
}

function togglePause() {
  if (!host) return
  if (phase.value === 'playing') host.pause()
  else if (phase.value === 'paused') host.resume()
}

function exit() {
  void router.push('/')
}

function onVisibility() {
  if (document.hidden && phase.value === 'playing') host?.pause()
}

function onKey(e: KeyboardEvent) {
  const key = e.key
  if (phase.value === 'choosing') {
    onOfferKey(e)
    return
  }
  const isGameKey = ['a', 'A', 'd', 'D', 'ArrowLeft', 'ArrowRight', 'w', 'W', 'ArrowUp', 's', 'S', 'ArrowDown', 'Escape', 'p', 'P', ' ', 'Enter'].includes(key)
  if (!isGameKey) return
  // Let Enter/Space activate focused buttons in overlays normally.
  if ((key === ' ' || key === 'Enter') && document.activeElement instanceof HTMLButtonElement) return
  e.preventDefault()
  if (e.repeat) return
  if (key === 'a' || key === 'A' || key === 'ArrowLeft') keyChop('left')
  else if (key === 'd' || key === 'D' || key === 'ArrowRight') keyChop('right')
  else if (key === 'w' || key === 'W' || key === 'ArrowUp') useActive()
  else if (key === 's' || key === 'S' || key === 'ArrowDown') useUltimate()
  else if (key === 'Escape' || key === 'p' || key === 'P') togglePause()
  else if (phase.value === 'ready') host?.start()
  else if (phase.value === 'paused') host?.resume()
  else if (phase.value === 'over') retry()
}

let keyPressTimer: number | undefined
/** Keyboard chops flash the matching on-screen button briefly. */
function keyChop(side: Side) {
  chop(side)
  window.clearTimeout(keyPressTimer)
  keyPressTimer = window.setTimeout(release, 90)
}

let offerOpenedAt = 0
watch(phase, (now) => {
  if (now === 'choosing') offerOpenedAt = performance.now()
})

/** 1/2/3 pick a card and R rerolls, after the same short guard the cards use. */
function onOfferKey(e: KeyboardEvent) {
  if (e.repeat || performance.now() - offerOpenedAt < 350) return
  const offer = snapshot.value?.offer
  if (!offer) return
  const index = ['1', '2', '3'].indexOf(e.key)
  if (index >= 0 && offer.cards[index]) {
    e.preventDefault()
    host?.chooseBlessing(offer.cards[index]!.id)
  } else if (e.key === 'r' || e.key === 'R') {
    e.preventDefault()
    host?.rerollBlessings()
  }
}

const BUFF_LABELS: Record<string, string> = { freezeTimer: '⏸ Time', drainMul: '⧗ Clock', scoreMul: '✦ Score', comboLock: '∞ Combo' }
function buffLabel(kind: string) {
  return BUFF_LABELS[kind] ?? kind
}

function onPointer(side: Side, e: PointerEvent) {
  e.preventDefault()
  chop(side)
}

/** Tapping the left or right half of the playfield chops too. */
function onStagePointer(e: PointerEvent) {
  const el = stageEl.value
  if (!el || phase.value !== 'ready' && phase.value !== 'playing') return
  const rect = el.getBoundingClientRect()
  chop(e.clientX < rect.left + rect.width / 2 ? 'left' : 'right')
}
</script>

<template>
  <section class="game-page">
    <header class="game-bar">
      <RouterLink to="/" class="icon-btn" aria-label="Back to arcade">◀</RouterLink>
      <div class="bar-title">
        <h1 class="game-title">{{ woodcutter.name }}</h1>
        <p class="stage-name">Stage {{ snapshot?.stageNumber ?? 1 }} · {{ snapshot?.stageName ?? 'Mossy Edge' }}</p>
      </div>
      <button
        type="button"
        class="icon-btn"
        :aria-label="phase === 'paused' ? 'Resume' : 'Pause'"
        :disabled="phase !== 'playing' && phase !== 'paused'"
        @click="togglePause"
      >
        {{ phase === 'paused' ? '▶' : 'II' }}
      </button>
    </header>

    <div class="hud" aria-live="off">
      <div class="hud-score">
        <span class="hud-label">Score</span>
        <strong class="score-value">{{ formatCount(snapshot?.score ?? 0) }}</strong>
      </div>
      <div class="hud-side">
        <span class="hud-label">Best</span>
        <strong>{{ formatCount(best) }}</strong>
      </div>
      <div class="hud-side hud-right">
        <span class="hud-label">Combo</span>
        <strong :class="{ hot: (snapshot?.combo ?? 0) >= 10 }">x{{ snapshot?.combo ?? 0 }}</strong>
      </div>
      <div class="timer" :class="{ low: timeLow }" role="progressbar" aria-label="Time left" :aria-valuenow="Math.round(timePct)" aria-valuemin="0" aria-valuemax="100">
        <div class="timer-fill" :style="{ width: timePct + '%' }"></div>
      </div>
    </div>

    <div class="stage-wrap">
      <div ref="stageEl" class="stage" @pointerdown="onStagePointer"></div>

      <p v-if="banner" class="banner">{{ banner }}</p>

      <div v-if="phase === 'ready'" class="overlay overlay--soft">
        <p class="overlay-title">Ready?</p>
        <p class="overlay-text touch-only">Tap <kbd>LEFT</kbd> or <kbd>RIGHT</kbd> to start.</p>
        <p class="overlay-text pointer-only"><kbd>A</kbd>/<kbd>←</kbd> or <kbd>D</kbd>/<kbd>→</kbd> to start. <kbd>W</kbd> skill, <kbd>S</kbd> ultimate, <kbd>Esc</kbd> pause.</p>
        <LoadoutPanel class="interactive loadout" @change="onLoadoutChange" />
        <nav class="game-links interactive" aria-label="Woodcutter">
          <RouterLink to="/woodcutter/shop">Shop</RouterLink>
          <RouterLink to="/woodcutter/codex">Codex</RouterLink>
          <RouterLink to="/leaderboard?game=woodcutter">Leaderboard</RouterLink>
        </nav>
      </div>

      <BlessingOffer
        v-else-if="phase === 'choosing' && snapshot?.offer"
        :key="snapshot.offer.cards.map((c) => c.id).join()"
        :cards="snapshot.offer.cards"
        :rerolls-left="snapshot.offer.rerollsLeft"
        @choose="(id) => host?.chooseBlessing(id)"
        @reroll="host?.rerollBlessings()"
      />

      <div v-else-if="phase === 'paused'" class="overlay" role="dialog" aria-label="Paused">
        <p class="overlay-title">Paused</p>
        <div class="overlay-actions">
          <PixelButton @click="host?.resume()">▶ Resume</PixelButton>
          <PixelButton variant="ghost" @click="exit">Exit to arcade</PixelButton>
        </div>
      </div>
    </div>

    <div v-if="phase === 'over' && outcome" class="results" role="dialog" aria-label="Game over">
        <p class="overlay-title danger">{{ outcome.reason === 'timeout' ? "Time's up" : 'Game over' }}</p>
        <p v-if="outcome.newBest" class="record">★ New record! ★</p>
        <p class="final-score">{{ formatCount(outcome.summary.score) }}</p>
        <p v-if="online.kind !== 'off'" class="online-line" :class="`online-${online.kind}`" aria-live="polite">
          <template v-if="online.kind === 'pending'">Sending score…</template>
          <template v-else-if="online.kind === 'saved'">
            Leaderboard rank #{{ online.rank }}<template v-if="online.newBest"> · new online best!</template>
            · <RouterLink to="/leaderboard?game=woodcutter">View</RouterLink>
          </template>
          <template v-else-if="online.kind === 'guest'">Playing as guest. <RouterLink to="/profile">Sign in</RouterLink> to join the leaderboard.</template>
          <template v-else>{{ online.message }}</template>
        </p>
        <dl class="summary">
          <div><dt>Best</dt><dd>{{ formatCount(Math.max(outcome.previousBest, outcome.summary.score)) }}</dd></div>
          <div><dt>Chops</dt><dd>{{ formatCount(outcome.summary.chops) }}</dd></div>
          <div><dt>Max combo</dt><dd>x{{ outcome.summary.maxCombo }}</dd></div>
          <div><dt>Stage</dt><dd>{{ outcome.summary.stage }}</dd></div>
          <div><dt>Time</dt><dd>{{ formatDuration(outcome.summary.durationMs) }}</dd></div>
          <div>
            <dt>vs best</dt>
            <dd>{{ outcome.newBest ? `+${formatCount(outcome.summary.score - outcome.previousBest)}` : `-${formatCount(outcome.previousBest - outcome.summary.score)}` }}</dd>
          </div>
        </dl>
        <p v-if="outcome.relics.length" class="taken">Relics: <span v-for="r in outcome.relics" :key="r">{{ r }}</span></p>
        <p v-if="outcome.blessings.length" class="taken">
          Blessings: <span v-for="b in outcome.blessings" :key="b.id" :class="`r-${b.rarity}`">{{ b.name }}<template v-if="b.stacks > 1"> x{{ b.stacks }}</template></span>
        </p>
        <div class="rewards">
          <p class="earned">
            <span class="gold">+{{ formatCount(outcome.settlement.goldEarned) }} Gold</span>
            <span class="soul">+{{ formatCount(outcome.settlement.soulEarned) }} Soul</span>
          </p>
          <p v-if="outcome.settlement.rewards.milestones.length" class="reward-line">
            Milestones: {{ outcome.settlement.rewards.milestones.map((m) => formatCount(m.score)).join(' · ') }}
          </p>
          <p v-if="outcome.settlement.mastery.levelAfter > outcome.settlement.mastery.levelBefore" class="reward-line mastery">
            {{ characterName(outcome.characterId) }} mastery level {{ outcome.settlement.mastery.levelAfter }}! (+{{ outcome.settlement.mastery.soul }} Soul)
          </p>
          <p v-for="a in outcome.settlement.achievements" :key="a.id" class="reward-line achievement">
            ★ {{ a.name }}
            <span v-if="a.reward.relicName">· Relic: {{ a.reward.relicName }}</span>
            <span v-if="a.reward.soul">· +{{ a.reward.soul }} Soul</span>
            <span v-if="a.reward.gold">· +{{ a.reward.gold }} Gold</span>
          </p>
        </div>
        <div class="overlay-actions">
          <PixelButton class="retry" @click="retry">↻ Retry</PixelButton>
          <PixelButton variant="ghost" @click="exit">Back to arcade</PixelButton>
        </div>
        <nav class="game-links" aria-label="Woodcutter">
          <RouterLink to="/woodcutter/shop">Shop</RouterLink>
          <RouterLink to="/woodcutter/codex">Codex</RouterLink>
          <RouterLink to="/leaderboard?game=woodcutter">Leaderboard</RouterLink>
        </nav>
        <p class="overlay-hint pointer-only"><kbd>Enter</kbd> / <kbd>Space</kbd> to retry</p>
    </div>

    <div class="skills-bar">
      <button
        type="button"
        class="skill-btn"
        :class="{ ready: snapshot?.activeReady && phase === 'playing' }"
        :disabled="phase !== 'playing' || !snapshot?.activeReady"
        :aria-label="`Active skill: ${snapshot?.activeName ?? ''}`"
        @pointerdown.prevent="useActive"
      >
        <span class="skill-fill" :style="{ width: Math.round((snapshot?.activeProgress ?? 1) * 100) + '%' }"></span>
        <span class="skill-label">{{ snapshot?.activeName }}</span>
        <span class="skill-state">{{ snapshot && !snapshot.activeReady ? Math.ceil(snapshot.activeCooldownMs / 1000) + 's' : 'GO' }}</span>
      </button>
      <div class="status" aria-live="polite">
        <span v-if="(snapshot?.shieldsLeft ?? 0) > 0" class="chip chip--shield">◆{{ snapshot?.shieldsLeft }}</span>
        <span v-if="blessingCount" class="chip chip--blessing" :title="`${blessingCount} Blessings`">✦{{ blessingCount }}</span>
        <span v-for="b in snapshot?.buffs ?? []" :key="b.kind + b.source" class="chip">{{ buffLabel(b.kind) }}</span>
      </div>
      <button
        type="button"
        class="skill-btn skill-btn--ult"
        :class="{ ready: snapshot?.ultimateReady && phase === 'playing' }"
        :disabled="phase !== 'playing' || !snapshot?.ultimateReady"
        :aria-label="`Ultimate: ${snapshot?.ultimateName ?? ''}`"
        @pointerdown.prevent="useUltimate"
      >
        <span class="skill-fill" :style="{ width: Math.round((snapshot?.ultimateProgress ?? 0) * 100) + '%' }"></span>
        <span class="skill-label">{{ snapshot?.ultimateName }}</span>
        <span class="skill-state">{{ snapshot?.ultimateReady ? 'GO' : Math.round((snapshot?.ultimateProgress ?? 0) * 100) + '%' }}</span>
      </button>
    </div>

    <div class="controls">
      <button
        type="button"
        class="chop-btn"
        :class="{ 'is-pressed': pressed === 'left' }"
        aria-label="Chop left"
        :disabled="phase === 'over' || phase === 'paused' || phase === 'choosing'"
        @pointerdown="onPointer('left', $event)"
        @pointerup="release"
        @pointerleave="release"
        @pointercancel="release"
        @contextmenu.prevent
      >
        ◀ <span>Left</span>
      </button>
      <button
        type="button"
        class="chop-btn"
        :class="{ 'is-pressed': pressed === 'right' }"
        aria-label="Chop right"
        :disabled="phase === 'over' || phase === 'paused' || phase === 'choosing'"
        @pointerdown="onPointer('right', $event)"
        @pointerup="release"
        @pointerleave="release"
        @pointercancel="release"
        @contextmenu.prevent
      >
        <span>Right</span> ▶
      </button>
    </div>
  </section>
</template>

<style scoped>
.game-page {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 480px;
  margin: 0 auto;
  height: min(900px, calc(100dvh - 180px));
  min-height: 560px;
  gap: 8px;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
}
.game-bar {
  display: grid;
  grid-template-columns: 44px 1fr 44px;
  align-items: center;
  gap: 8px;
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  background: var(--surface-elevated);
  color: var(--text);
  text-decoration: none;
  font-family: var(--font-pixel);
  font-size: 12px;
  border: none;
  box-shadow: inset -3px -3px 0 var(--shade);
  cursor: pointer;
}
.icon-btn:disabled {
  opacity: 0.4;
  cursor: default;
}
.bar-title {
  text-align: center;
  min-width: 0;
}
.game-title {
  font-family: var(--font-pixel);
  font-size: 13px;
  color: var(--primary);
  margin: 0;
}
.stage-name {
  margin: 4px 0 0;
  font-size: 0.75rem;
  color: var(--secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hud {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  grid-template-areas:
    'best score combo'
    'timer timer timer';
  align-items: end;
  gap: 6px 8px;
}
.hud-score {
  grid-area: score;
  text-align: center;
}
.hud-side:not(.hud-right) {
  grid-area: best;
}
.hud-right {
  grid-area: combo;
  text-align: right;
}
.hud-label {
  display: block;
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--muted);
}
.hud strong {
  font-family: var(--font-pixel);
  font-size: 12px;
}
.hud .score-value {
  font-size: 26px;
  color: var(--text);
  text-shadow: 3px 3px 0 #000;
}
.hud strong.hot {
  color: var(--primary);
}
.timer {
  grid-area: timer;
  height: 14px;
  background: var(--bg);
  border: 2px solid var(--surface-elevated);
  overflow: hidden;
}
.timer-fill {
  height: 100%;
  background: var(--secondary);
  box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.25);
}
.timer.low .timer-fill {
  background: var(--danger);
}

.stage-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  background: var(--bg);
  border: 3px solid var(--surface-elevated);
  overflow: hidden;
}
.stage {
  position: absolute;
  inset: 0;
}
.stage :deep(canvas) {
  image-rendering: pixelated;
}
.banner {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  padding: 8px 12px;
  background: rgba(16, 23, 43, 0.85);
  border: 2px solid var(--primary);
  color: var(--primary);
  font-family: var(--font-pixel);
  font-size: 9px;
  white-space: nowrap;
  pointer-events: none;
}
.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 16px;
  text-align: center;
  background: rgba(10, 14, 28, 0.82);
}
.overlay--soft {
  background: linear-gradient(to bottom, rgba(10, 14, 28, 0.85), rgba(10, 14, 28, 0.2) 55%, transparent);
  justify-content: flex-start;
  padding-top: 28px;
  pointer-events: none;
}
.interactive {
  pointer-events: auto;
}
/* On short screens the loadout scrolls, so the links below it always stay in view. */
.loadout {
  flex: 0 1 auto;
  min-height: 0;
  overflow-y: auto;
}
/* Shop, Codex and Leaderboard, reachable from the ready and results screens. */
.game-links {
  flex: none;
  display: flex;
  gap: 6px;
  width: 100%;
  max-width: 360px;
}
.game-links a {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 0 8px;
  font-family: var(--font-pixel);
  font-size: 9px;
  color: var(--secondary);
  text-decoration: none;
  background: rgba(16, 23, 43, 0.94);
  border: 2px solid var(--surface-elevated);
}
.overlay-title {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 18px;
  color: var(--primary);
}
.overlay-title.danger {
  color: var(--danger);
}
.overlay-text {
  margin: 0;
  font-size: 0.9rem;
}
.overlay-hint {
  margin: 0;
  font-size: 0.8rem;
  color: var(--muted);
}
.overlay-actions {
  display: grid;
  gap: 10px;
  width: min(260px, 100%);
}
.online-line {
  margin: 0 0 10px;
  font-size: 0.8rem;
  color: var(--muted);
}
.online-line a {
  color: var(--secondary);
}
.online-saved {
  color: var(--secondary);
}
.online-rejected,
.online-failed {
  color: var(--danger);
}
.results {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: calc(16px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom));
  overflow-y: auto;
  text-align: center;
  background: rgba(10, 14, 28, 0.94);
}
/* Centre when it fits, scroll from the top when it doesn't. */
.results > :first-child {
  margin-top: auto;
}
.results > :last-child {
  margin-bottom: auto;
}
.rewards {
  width: min(320px, 100%);
  padding: 10px;
  background: var(--surface);
  border: 2px solid var(--primary-shade);
}
.earned {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 11px;
}
.earned .gold {
  color: var(--primary);
}
.earned .soul {
  color: var(--soul);
}
.reward-line {
  margin: 6px 0 0;
  font-size: 0.75rem;
  color: var(--muted);
}
.reward-line.mastery {
  color: var(--secondary);
}
.reward-line.achievement {
  color: var(--primary);
}
.record {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 11px;
  color: var(--primary);
  animation: blink 0.6s steps(2) infinite;
}
@keyframes blink {
  50% {
    opacity: 0.3;
  }
}
.final-score {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 34px;
  text-shadow: 4px 4px 0 #000;
}
.summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin: 0;
  width: min(300px, 100%);
}
.summary div {
  background: var(--surface);
  padding: 6px 4px;
}
.summary dt {
  font-size: 0.6rem;
  text-transform: uppercase;
  color: var(--muted);
}
.summary dd {
  margin: 2px 0 0;
  font-family: var(--font-pixel);
  font-size: 10px;
}

.skills-bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 8px;
  align-items: center;
}
.skill-btn {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 48px;
  padding: 0 10px;
  background: var(--surface);
  border: 2px solid var(--surface-elevated);
  color: var(--muted);
  font-family: var(--font-body);
  font-size: 0.72rem;
  text-align: left;
  cursor: pointer;
  touch-action: none;
}
.skill-btn:disabled {
  cursor: default;
}
.skill-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: rgba(110, 231, 200, 0.14);
  pointer-events: none;
}
.skill-btn--ult .skill-fill {
  background: rgba(155, 107, 255, 0.22);
}
.skill-label,
.skill-state {
  position: relative;
}
.skill-label {
  font-weight: 600;
  line-height: 1.2;
}
.skill-state {
  font-family: var(--font-pixel);
  font-size: 8px;
}
.skill-btn.ready {
  color: var(--bg);
  background: var(--secondary);
  border-color: var(--secondary);
}
.skill-btn--ult.ready {
  color: var(--text);
  background: var(--soul);
  border-color: var(--soul);
  animation: pulse 0.8s steps(2) infinite;
}
@keyframes pulse {
  50% {
    box-shadow: 0 0 0 3px rgba(155, 107, 255, 0.45);
  }
}
.status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 44px;
}
.chip {
  font-size: 0.62rem;
  padding: 1px 4px;
  background: var(--surface-elevated);
  white-space: nowrap;
}
.chip--blessing {
  color: var(--primary);
  font-family: var(--font-pixel);
  font-size: 8px;
}
.chip--shield {
  color: var(--secondary);
  font-family: var(--font-pixel);
  font-size: 8px;
}

.taken {
  margin: 0;
  max-width: 320px;
  font-size: 0.72rem;
  color: var(--muted);
}
.taken span:not(:last-child)::after {
  content: ', ';
  color: var(--muted);
}
.r-rare {
  color: #5aa9ff;
}
.r-epic {
  color: var(--soul);
}
.r-legendary {
  color: var(--primary);
}
.r-common {
  color: var(--text);
}

.controls {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.chop-btn {
  min-height: 84px;
  font-family: var(--font-pixel);
  font-size: 14px;
  color: var(--bg);
  background: var(--primary);
  border: none;
  box-shadow:
    inset -5px -5px 0 var(--primary-shade),
    0 5px 0 #000;
  cursor: pointer;
  touch-action: none;
}
.chop-btn span {
  font-size: 11px;
}
.chop-btn.is-pressed {
  transform: translateY(4px);
  box-shadow: inset -5px -5px 0 var(--primary-shade);
}
.chop-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

@media (max-width: 719px) {
  .game-page {
    max-width: none;
    height: 100dvh;
    min-height: 0;
    padding: calc(8px + env(safe-area-inset-top)) 10px calc(10px + env(safe-area-inset-bottom));
  }
}
/* Short phones: tighter Ready screen so the loadout panel fits above the controls. */
@media (max-height: 700px) {
  .overlay--soft {
    padding-top: 10px;
    gap: 6px;
  }
  .overlay--soft .overlay-title {
    font-size: 14px;
  }
}
/* Laptops: the keyboard is the main control, so the on-screen buttons give their height to the Ready screen. */
@media (min-width: 720px) and (max-height: 860px) {
  .overlay--soft {
    padding-top: 10px;
    gap: 8px;
  }
  .overlay--soft .overlay-title {
    display: none;
  }
  .overlay--soft .overlay-text {
    font-size: 0.75rem;
  }
  .chop-btn {
    min-height: 56px;
  }
}
/* Very short screens (landscape phones): smaller buttons so the tree stays visible. */
@media (max-height: 560px) {
  .chop-btn {
    min-height: 56px;
  }
  .skill-btn {
    min-height: 40px;
  }
  .game-page {
    min-height: 0;
    height: 100dvh;
  }
}
</style>
