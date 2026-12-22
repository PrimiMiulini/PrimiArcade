<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import BlessingOffer from '@/components/BlessingOffer.vue'
import PixelButton from '@/components/PixelButton.vue'
import { formatCount } from '@/app/services/format'
import type { SubmitStatus } from '@/app/services/scoreboard'
import { settings } from '@/app/services/settings'
import { towerUp } from '@/games/registry'
import { EVENTS } from '@/games/towerup/config'
import { TowerUpHost, type TowerOutcome, type TowerSnapshot } from '@/games/towerup/host'
import { prepareTowerRun, submitTowerRun } from '@/games/towerup/online'
import { loadTowerRecords } from '@/games/towerup/records'

const router = useRouter()
const canvas = ref<HTMLCanvasElement | null>(null)
const snapshot = shallowRef<TowerSnapshot | null>(null)
const outcome = shallowRef<TowerOutcome | null>(null)
const best = ref(loadTowerRecords().bestFloors)
const message = ref<string | null>(null)
const phase = computed(() => snapshot.value?.phase ?? 'ready')
/** The banner at the bottom of the screen: what is going on and what to do about it. */
const banner = computed(() => {
  const e = snapshot.value?.event
  if (!e || phase.value === 'contract') return null
  const drops = `${e.dropsLeft} ${e.dropsLeft === 1 ? 'drop' : 'drops'}`
  const perfects = `${e.perfectsNeeded - e.perfects} ${e.perfectsNeeded - e.perfects === 1 ? 'Perfect' : 'Perfects'}`
  const tone = e.warning ? 'warning' : e.threat ? 'danger' : 'good'
  const show = (title: string, hint: string) => ({ tone, title, hint })
  if (e.warning && e.kind !== 'quake') {
    const hints: Partial<Record<typeof e.kind, string>> = {
      wind: 'The tower will start to sway',
      blackout: 'Remember where the tower stands',
      fog: 'The top of the tower will disappear',
    }
    return show(`${e.name} in ${drops}`, hints[e.kind] ?? '')
  }
  switch (e.kind) {
    case 'quake':
      if (!e.warning) return show(`${e.name}!`, 'Hold on!')
      if (e.perfects >= e.perfectsNeeded) return { tone: 'good', title: `${e.name} in ${drops}`, hint: 'Tower braced. You are safe!' }
      return show(`${e.name} in ${drops}`, `Land ${perfects} to brace the tower`)
    case 'wind':
      return show(e.name, `Time it with the sway. ${drops} left`)
    case 'blackout':
      return show(e.name, `Use the searchlight. ${drops} left`)
    case 'fog':
      return show(e.name, `Trust your rhythm. ${drops} left`)
    case 'heist':
      return show(`${e.name}: ${Math.ceil(e.timeLeft)}s`, 'Land a Perfect to scare it off')
    case 'zerog':
      return show(e.name, `Tap again to stop it. ${drops} left`)
    case 'twin':
      return show(e.name, `Two floors per drop. ${drops} left`)
    case 'golden':
      return show(e.name, 'Perfect: full width. No penalty if you miss')
    case 'contract':
      return show(e.name, `Land ${perfects} in a row`)
    case 'rush':
      return show(`${e.name}: ${Math.ceil(e.timeLeft)}s`, "Tap, tap, tap! You can't miss")
  }
})
/** Shown from two Perfects in a row, so the way to a Rush Hour is easy to spot. */
const streak = computed(() => {
  const n = snapshot.value?.rushStreak ?? 0
  return n >= 2 ? Math.min(n, EVENTS.rushStreak) : 0
})
/** What happened to the last run's score online (nothing to show for offline builds). */
const online = ref<SubmitStatus>({ kind: 'off' })
let host: TowerUpHost | null = null
let messageTimer: number | undefined
/** Blocks retry for a moment after a miss, so one tap too many doesn't skip the results. */
let overAt = 0
const RETRY_LOCK_MS = 450
/** Same guard as the Blessing cards, for the number keys. */
let offerOpenedAt = 0
const OFFER_LOCK_MS = 350

onMounted(() => {
  prepareTowerRun()
  if (!canvas.value) return
  host = new TowerUpHost(canvas.value, {
    onUpdate: (s) => (snapshot.value = s),
    onMessage: showMessage,
    onGameOver: (o) => {
      overAt = performance.now()
      outcome.value = o
      best.value = Math.max(best.value, o.summary.floors)
      void sendScore(o)
    },
    reducedMotion: () => settings.reducedMotion,
  })
  // Dev server only: lets browser tests read the run. Not included in production builds.
  if (import.meta.env.DEV) Object.assign(window, { __towerup: host })
  window.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onVisibility)
})

async function sendScore(o: TowerOutcome) {
  online.value = { kind: 'pending' }
  // This takes the current ticket right away, so the next run's ticket can be asked for now.
  const sent = submitTowerRun(o.summary, o.drops)
  prepareTowerRun()
  const status = await sent
  if (outcome.value === o) online.value = status
}

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', onVisibility)
  window.clearTimeout(messageTimer)
  host?.destroy()
  host = null
})

watch(phase, (now) => {
  if (now === 'choosing' || now === 'contract') offerOpenedAt = performance.now()
})

function showMessage(text: string) {
  message.value = text
  window.clearTimeout(messageTimer)
  messageTimer = window.setTimeout(() => (message.value = null), 1300)
}

function drop() {
  if (phase.value === 'ready' || phase.value === 'playing') host?.drop()
}

function retry() {
  if (performance.now() - overAt < RETRY_LOCK_MS) return
  outcome.value = null
  message.value = null
  host?.restart()
}

/** The same short lock for taps: the player may still be tapping when the contract pops up. */
function answerContract(sign: boolean) {
  if (performance.now() - offerOpenedAt >= OFFER_LOCK_MS) host?.answerContract(sign)
}

function togglePause() {
  if (phase.value === 'playing') host?.pause()
  else if (phase.value === 'paused') host?.resume()
}

function exit() {
  void router.push('/')
}

function onVisibility() {
  if (document.hidden) host?.pause()
}

function onKey(e: KeyboardEvent) {
  if (e.repeat) return
  const key = e.key.toLowerCase()
  if (phase.value === 'choosing') {
    if (performance.now() - offerOpenedAt < OFFER_LOCK_MS) return
    const card = snapshot.value?.offer?.cards[['1', '2', '3'].indexOf(key)]
    if (card) host?.chooseBlessing(card.id)
    else if (key === 'r') host?.reroll()
    return
  }
  if (phase.value === 'contract') {
    if (performance.now() - offerOpenedAt < OFFER_LOCK_MS) return
    if (key === '1') host?.answerContract(true)
    else if (key === '2') host?.answerContract(false)
    return
  }
  if (key === 'escape' || key === 'p') {
    e.preventDefault()
    togglePause()
    return
  }
  if (key !== ' ' && key !== 'enter' && key !== 'arrowdown') return
  // Let Enter and Space press a focused overlay button normally.
  if (key !== 'arrowdown' && phase.value !== 'playing' && document.activeElement?.closest('a, button')) return
  e.preventDefault()
  if (phase.value === 'paused') host?.resume()
  else if (phase.value === 'over') retry()
  else drop()
}
</script>

<template>
  <section class="game-page">
    <header class="game-bar">
      <RouterLink to="/" class="icon-btn" aria-label="Back to arcade">◀</RouterLink>
      <div class="bar-title">
        <h1>{{ towerUp.name }}</h1>
        <p>{{ snapshot?.world }}</p>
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

    <div class="stage" @pointerdown.prevent="drop">
      <div class="screen">
        <canvas ref="canvas" role="img" aria-label="Your tower and the crane"></canvas>

        <div class="hud">
          <div>
            Best<b>{{ formatCount(best) }}</b>
          </div>
          <div class="hud-floor">
            Floor<b>{{ formatCount(snapshot?.floors ?? 1) }}</b>
          </div>
          <div class="hud-combo">
            Combo<b>x{{ snapshot?.combo ?? 0 }}</b>
          </div>
        </div>
        <div v-if="snapshot && (snapshot.shields || snapshot.autoPerfectLeft || snapshot.blessings || streak)" class="chips">
          <span v-if="snapshot.shields">Safety Net {{ snapshot.shields }}</span>
          <span v-if="snapshot.autoPerfectLeft">Magnet {{ snapshot.autoPerfectLeft }}</span>
          <span v-if="streak" class="streak">Rush {{ streak }}/{{ EVENTS.rushStreak }}</span>
          <span v-if="snapshot.blessings">✦ {{ snapshot.blessings }}</span>
        </div>

        <div v-if="banner && phase !== 'over'" class="event" :class="banner.tone" role="status">
          <b>{{ banner.title }}</b>
          <span>{{ banner.hint }}</span>
        </div>

        <p v-if="phase === 'ready'" class="message">Tap to drop<br />the floor</p>
        <p v-else-if="message && phase === 'playing'" class="message" :class="{ low: snapshot && snapshot.floors >= 5 }" aria-live="polite">{{ message }}</p>
      </div>

      <BlessingOffer
        v-if="phase === 'choosing' && snapshot?.offer"
        :key="snapshot.offer.cards.map((c) => c.id).join()"
        :cards="snapshot.offer.cards"
        :rerolls-left="snapshot.offer.rerollsLeft"
        note="The crane is waiting."
        @pointerdown.stop
        @choose="(id) => host?.chooseBlessing(id)"
        @reroll="host?.reroll()"
      />

      <div v-else-if="phase === 'contract'" class="overlay" role="dialog" aria-label="Risky contract" @pointerdown.stop>
        <p class="overlay-title">Risky contract</p>
        <p>Land {{ EVENTS.contractPerfects }} Perfects in a row.</p>
        <p class="deal"><b class="win">Win</b> a {{ EVENTS.rushSeconds }}-second Rush Hour</p>
        <p class="deal"><b class="lose">Fail</b> and an earthquake takes {{ EVENTS.quakeLoss }} floors</p>
        <p class="muted pointer-only"><kbd>1</kbd> sign <kbd>2</kbd> no thanks</p>
        <PixelButton @click="answerContract(true)">Sign it</PixelButton>
        <PixelButton variant="ghost" @click="answerContract(false)">No thanks</PixelButton>
      </div>

      <div v-else-if="phase === 'paused'" class="overlay" role="dialog" aria-label="Paused" @pointerdown.stop>
        <p class="overlay-title">Paused</p>
        <PixelButton @click="host?.resume()">▶ Resume</PixelButton>
        <PixelButton variant="ghost" @click="exit">Exit to arcade</PixelButton>
      </div>

      <div v-else-if="phase === 'over' && outcome" class="overlay results" role="dialog" aria-label="Game over" @pointerdown.stop>
        <p class="overlay-title danger">Missed!</p>
        <p class="final">
          <b>{{ formatCount(outcome.summary.floors) }}</b> {{ outcome.summary.floors === 1 ? 'floor' : 'floors' }}
        </p>
        <p v-if="outcome.newBest" class="record">★ New record! ★</p>
        <p v-else class="muted">Your best is {{ formatCount(outcome.previousBest) }}</p>
        <dl>
          <div>
            <dt>Perfects</dt>
            <dd>{{ formatCount(outcome.summary.perfects) }}</dd>
          </div>
          <div>
            <dt>Max combo</dt>
            <dd>x{{ outcome.summary.maxCombo }}</dd>
          </div>
          <div>
            <dt>Survived</dt>
            <dd>{{ formatCount(outcome.survived) }}</dd>
          </div>
        </dl>
        <p v-if="outcome.blessings.length" class="muted">
          Blessings: {{ outcome.blessings.map((b) => (b.stacks > 1 ? `${b.name} x${b.stacks}` : b.name)).join(', ') }}
        </p>
        <p v-if="online.kind !== 'off'" class="muted" aria-live="polite">
          <template v-if="online.kind === 'pending'">Sending score…</template>
          <template v-else-if="online.kind === 'saved'"
            >Leaderboard rank #{{ online.rank }}<template v-if="online.newBest"> · new online best!</template></template
          >
          <template v-else-if="online.kind === 'guest'">Playing as guest. <RouterLink to="/profile">Sign in</RouterLink> to join the leaderboard.</template>
          <template v-else>{{ online.message }}</template>
        </p>
        <PixelButton @click="retry">↻ Retry</PixelButton>
        <PixelButton variant="ghost" to="/leaderboard?game=tower-up">Leaderboard</PixelButton>
        <PixelButton variant="ghost" @click="exit">Back to arcade</PixelButton>
      </div>
    </div>

    <button type="button" class="drop-btn" :disabled="phase !== 'ready' && phase !== 'playing'" @pointerdown.prevent="drop" @contextmenu.prevent>Drop</button>
    <p class="keys pointer-only"><kbd>Space</kbd> drop <kbd>Esc</kbd> pause</p>
  </section>
</template>

<style scoped>
.game-page {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  max-width: 480px;
  height: min(900px, calc(100dvh - 180px));
  min-height: 560px;
  margin: 0 auto;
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
  font-family: var(--font-pixel);
  font-size: 12px;
  color: var(--text);
  text-decoration: none;
  background: var(--surface-elevated);
  border: none;
  box-shadow: inset -3px -3px 0 var(--shade);
  cursor: pointer;
}
.icon-btn:disabled {
  opacity: 0.4;
  cursor: default;
}
.bar-title {
  min-width: 0;
  text-align: center;
}
.bar-title h1 {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 13px;
  color: var(--primary);
}
.bar-title p {
  margin: 4px 0 0;
  font-size: 0.8rem;
  color: var(--secondary);
}

.stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  container-type: size;
  background: var(--shade);
  cursor: pointer;
}
/* The largest 3:5 box that fits the space between the title and the Drop button. */
.screen {
  position: relative;
  width: min(100cqw, 60cqh);
  aspect-ratio: 3 / 5;
}
.screen canvas {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
}
.hud,
.message {
  --edge: #1c2447;
  position: absolute;
  color: #fff;
  text-shadow:
    0 2px 0 var(--edge),
    2px 0 0 var(--edge),
    -2px 0 0 var(--edge),
    0 -2px 0 var(--edge);
  pointer-events: none;
}
.hud {
  inset: 8px 10px auto;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  font-size: 0.8rem;
  font-weight: 600;
  line-height: 1.3;
}
.hud b {
  display: block;
  font-family: var(--font-pixel);
  font-size: 15px;
  font-weight: 400;
  line-height: 1.4;
}
.hud-floor {
  text-align: center;
}
.hud-floor b {
  font-size: 22px;
}
.hud-combo {
  text-align: right;
}
.chips {
  position: absolute;
  top: 17.5%;
  left: 8px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  pointer-events: none;
}
.chips span {
  padding: 2px 6px;
  font-size: 0.8rem;
  font-weight: 600;
  background: rgba(12, 18, 34, 0.82);
}
.message {
  inset: 26% 8px auto;
  margin: 0;
  font-family: var(--font-pixel);
  font-size: 14px;
  line-height: 1.8;
  text-align: center;
}
.message.low {
  /* From here on the tower fills the lower half, so use the gap under the hanging floor. */
  top: 42%;
}
.event {
  --tone: var(--primary);
  position: absolute;
  inset: auto 8px 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  text-align: center;
  background: rgba(12, 18, 34, 0.9);
  border: 2px solid var(--tone);
  pointer-events: none;
}
.event b {
  font-family: var(--font-pixel);
  font-size: 11px;
  font-weight: 400;
  line-height: 1.4;
  color: var(--tone);
}
.event span {
  font-size: 0.8rem;
}
.event.danger {
  --tone: var(--danger);
}
.event.good {
  --tone: var(--secondary);
}

.overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px;
  overflow-y: auto;
  text-align: center;
  background: rgba(10, 14, 28, 0.88);
  cursor: default;
}
.overlay > :first-child {
  margin-top: auto;
}
.overlay > :last-child {
  margin-bottom: auto;
}
.overlay p {
  margin: 0;
}
.overlay > .pixel-btn {
  flex-shrink: 0;
  width: min(260px, 100%);
}
.overlay-title {
  font-family: var(--font-pixel);
  font-size: 18px;
  color: var(--primary);
}
.overlay-title.danger {
  color: var(--danger);
}
.final b {
  display: block;
  font-family: var(--font-pixel);
  font-size: 40px;
  font-weight: 400;
  line-height: 1.3;
  text-shadow: 4px 4px 0 #000;
}
.record {
  font-family: var(--font-pixel);
  font-size: 12px;
  color: var(--primary);
}
.muted {
  max-width: 320px;
  font-size: 0.85rem;
  color: var(--muted);
}
.muted a {
  color: var(--secondary);
}
.deal {
  font-size: 0.9rem;
}
.win {
  color: var(--secondary);
}
.lose {
  color: var(--danger);
}
.streak {
  color: var(--primary);
}
.results dl {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  width: min(300px, 100%);
  margin: 0;
}
.results dl div {
  padding: 8px 4px;
  background: var(--surface);
}
.results dt {
  font-size: 0.8rem;
  color: var(--muted);
}
.results dd {
  margin: 2px 0 0;
  font-family: var(--font-pixel);
  font-size: 11px;
}

.drop-btn {
  flex-shrink: 0;
  min-height: 84px;
  font-family: var(--font-pixel);
  font-size: 16px;
  color: var(--bg);
  background: var(--primary);
  border: none;
  box-shadow:
    inset -5px -5px 0 var(--primary-shade),
    0 5px 0 #000;
  cursor: pointer;
  touch-action: none;
}
.drop-btn:active:not(:disabled) {
  transform: translateY(4px);
  box-shadow: inset -5px -5px 0 var(--primary-shade);
}
.drop-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
.keys {
  margin: 4px 0 0;
  font-size: 0.8rem;
  text-align: center;
  color: var(--muted);
}

@media (max-width: 719px) {
  .game-page {
    max-width: none;
    height: 100dvh;
    min-height: 0;
    padding: calc(8px + env(safe-area-inset-top)) 10px calc(12px + env(safe-area-inset-bottom));
  }
}
@media (max-height: 700px) {
  .drop-btn {
    min-height: 64px;
  }
}
</style>
