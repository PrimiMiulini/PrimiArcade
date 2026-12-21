<script setup lang="ts">
import PixelButton from '@/components/PixelButton.vue'
import CharacterPortrait from '@/components/CharacterPortrait.vue'
import WalletBar from '@/components/WalletBar.vue'
import { getCharacter } from '@/games/woodcutter/config/characters'
import { activeCharacterId } from '@/games/woodcutter/progress'
import WoodcutterArt from '@/components/WoodcutterArt.vue'
import { formatCount } from '@/app/services/format'
import { playerLabel } from '@/app/services/profile'
import { comingSoon, woodcutter } from '@/games/registry'
import { loadRecords } from '@/games/woodcutter/records'
import { apiEnabled } from '@/app/services/api'

const records = loadRecords()
const online = apiEnabled()
const hero = getCharacter(activeCharacterId())
const lastRun = records.recentRuns[0]
</script>

<template>
  <section class="hero">
    <p class="hero-hello">Welcome, {{ playerLabel() }}</p>
    <h1 class="hero-title">PRIMI <span>ARCADE</span></h1>
    <p class="hero-tagline">One More Run. One More Record.</p>
    <WalletBar class="hero-wallet" />
  </section>

  <section class="featured" aria-labelledby="featured-title">
    <div class="featured-art">
      <WoodcutterArt />
    </div>
    <div class="featured-body">
      <p class="eyebrow">The Forgotten Woods</p>
      <h2 id="featured-title" class="featured-title">{{ woodcutter.name }}</h2>
      <p class="featured-tagline">{{ woodcutter.tagline }}</p>
      <div class="featured-play">
        <div class="featured-best">
          <span class="best-label">Your best</span>
          <span v-if="records.totalRuns > 0" class="best-value">{{ formatCount(records.personalBest) }}</span>
          <span v-else class="best-empty">No runs yet</span>
        </div>
        <PixelButton :to="woodcutter.route" class="play-btn">▶ Play</PixelButton>
      </div>

      <p class="featured-desc">{{ woodcutter.description }}</p>

      <div class="hero-pick">
        <CharacterPortrait :id="hero.id" :size="36" />
        <p>
          Playing as <b>{{ hero.name }}</b> <span>{{ hero.role }}</span><br />
          <small v-if="lastRun">Last run: {{ formatCount(lastRun.score) }} points, stage {{ lastRun.stage }}</small>
          <small v-else>Change hero and Relics on the Ready screen.</small>
        </p>
      </div>

      <ul class="controls" aria-label="Controls">
        <li class="touch-only">Tap <kbd>LEFT</kbd> or <kbd>RIGHT</kbd> to chop</li>
        <li class="pointer-only"><kbd>A</kbd> / <kbd>←</kbd> chop left</li>
        <li class="pointer-only"><kbd>D</kbd> / <kbd>→</kbd> chop right</li>
      </ul>
    </div>
  </section>

  <nav class="quick" aria-label="More">
    <RouterLink to="/shop" class="quick-link"><b>Shop</b><span>Characters and Relics for Soul</span></RouterLink>
    <RouterLink to="/codex" class="quick-link"><b>Codex</b><span>Heroes, Blessings, feats and your Chronicle</span></RouterLink>
    <RouterLink v-if="online" to="/leaderboard" class="quick-link"><b>Leaderboard</b><span>Best verified scores online</span></RouterLink>
  </nav>

  <section class="soon" aria-labelledby="soon-title">
    <h2 id="soon-title" class="soon-title">More games coming soon</h2>
    <ul class="soon-list">
      <li v-for="game in comingSoon" :key="game.name" class="soon-item" aria-disabled="true">
        <span class="soon-name">{{ game.name }}</span>
        <span class="soon-hint">{{ game.hint }}</span>
        <span class="soon-badge">Coming soon</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.hero {
  text-align: center;
  padding: 24px 0 32px;
}
.hero-hello {
  color: var(--secondary);
  margin: 0 0 12px;
}
.hero-wallet {
  justify-content: center;
  margin-top: 16px;
}
.hero-title {
  font-family: var(--font-pixel);
  font-size: clamp(24px, 7vw, 48px);
  margin: 0;
  line-height: 1.2;
  text-shadow: 4px 4px 0 #000;
}
.hero-title span {
  color: var(--primary);
}
.hero-tagline {
  font-family: var(--font-pixel);
  font-size: clamp(9px, 2.4vw, 12px);
  color: var(--muted);
  margin: 16px 0 0;
}

.featured {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  background: var(--surface);
  border: 4px solid var(--surface-elevated);
  box-shadow: 8px 8px 0 #000;
}
.featured-art {
  background: #1b2a47;
  border-right: 4px solid var(--surface-elevated);
  display: flex;
  align-items: center;
}
.featured-body {
  padding: 24px;
}
.eyebrow {
  margin: 0;
  font-size: 0.75rem;
  letter-spacing: 2px;
  text-transform: uppercase;
  color: var(--secondary);
}
.featured-title {
  font-family: var(--font-pixel);
  font-size: 22px;
  color: var(--primary);
  margin: 10px 0 8px;
}
.featured-tagline {
  margin: 0 0 12px;
  font-weight: 600;
}
.featured-desc {
  margin: 0 0 16px;
  color: var(--muted);
  line-height: 1.6;
}
.featured-play {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 20px;
}
.featured-best {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.best-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--muted);
}
.best-value {
  font-family: var(--font-pixel);
  font-size: 18px;
  color: var(--primary);
}
.best-empty {
  font-family: var(--font-pixel);
  font-size: 10px;
  color: var(--muted);
}
.controls {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 0.85rem;
  color: var(--muted);
}

.hero-pick {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 16px;
  background: var(--bg);
  border: 2px solid var(--surface-elevated);
}
.hero-pick p {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.4;
}
.hero-pick b {
  color: var(--primary);
}
.hero-pick span,
.hero-pick small {
  color: var(--muted);
}
.quick {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 24px;
}
.quick-link:nth-child(3) {
  grid-column: 1 / -1;
}
.quick-link {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px;
  min-height: 64px;
  text-decoration: none;
  color: var(--muted);
  font-size: 0.78rem;
  background: var(--surface);
  border: 2px solid var(--surface-elevated);
  box-shadow: 4px 4px 0 #000;
}
.quick-link b {
  font-family: var(--font-pixel);
  font-size: 11px;
  font-weight: 400;
  color: var(--secondary);
}
.soon {
  margin-top: 40px;
}
.soon-title {
  font-family: var(--font-pixel);
  font-size: 12px;
  color: var(--muted);
  margin: 0 0 16px;
}
.soon-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}
.soon-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px;
  border: 2px dashed var(--surface-elevated);
  color: var(--muted);
  cursor: default;
}
.soon-name {
  font-family: var(--font-pixel);
  font-size: 11px;
}
.soon-hint {
  font-size: 0.85rem;
}
.soon-badge {
  align-self: flex-start;
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 1px;
  padding: 2px 6px;
  background: var(--surface);
}

@media (max-width: 719px) {
  .hero {
    padding: 4px 0 16px;
  }
  .hero-hello {
    margin-bottom: 8px;
  }
  .hero-tagline {
    margin-top: 10px;
  }
  .featured {
    grid-template-columns: 1fr;
    box-shadow: 6px 6px 0 #000;
  }
  .featured-art {
    border-right: none;
    border-bottom: 4px solid var(--surface-elevated);
    height: 180px;
    justify-content: center;
  }
  .featured-art :deep(svg) {
    width: 100%;
    height: 100%;
  }
  .featured-body {
    padding: 16px;
  }
  .featured-title {
    margin-top: 6px;
  }
  /* Big, full-width Play button within thumb reach. */
  .featured-play {
    flex-direction: column;
    align-items: stretch;
  }
  .play-btn {
    min-height: 64px;
    font-size: 16px;
  }
  .soon {
    margin-top: 32px;
  }
}
/* Short phones (e.g. iPhone SE): keep the Play button above the tab bar. */
@media (max-width: 719px) and (max-height: 700px) {
  .hero-hello,
  .hero-tagline {
    display: none;
  }
  .featured-art {
    height: 120px;
  }
  .featured-tagline {
    margin-bottom: 8px;
  }
}
</style>
