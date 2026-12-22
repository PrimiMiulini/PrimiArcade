<script setup lang="ts">
import ArcadeBowl from '@/components/ArcadeBowl.vue'
import GameCard from '@/components/GameCard.vue'
import { playerLabel } from '@/app/services/profile'
import { comingSoon, games } from '@/games/registry'
</script>

<template>
  <section class="hero">
    <div class="hero-text">
      <h1 class="hero-title">PRIMI <span>ARCADE</span></h1>
      <p class="hero-tagline">One bowl. Many games.</p>
      <p class="hero-hello">Hi {{ playerLabel() }}, what are you playing?</p>
    </div>
    <ArcadeBowl class="hero-bowl" />
  </section>

  <div class="shelf">
    <section aria-labelledby="games-title">
      <h2 id="games-title" class="section-title">Pick a game</h2>
      <div class="grid">
        <GameCard v-for="game in games" :key="game.slug" :game="game" />
      </div>
    </section>

    <section aria-labelledby="soon-title">
      <h2 id="soon-title" class="section-title">Still cooking</h2>
      <ul class="soon">
        <li v-for="game in comingSoon" :key="game.name">
          <b>{{ game.name }}</b>
          <span>{{ game.hint }}</span>
          <small>Coming soon</small>
        </li>
      </ul>
    </section>
  </div>

  <nav aria-labelledby="more-title">
    <h2 id="more-title" class="section-title">Your stuff</h2>
    <div class="quick">
      <RouterLink to="/shop" class="quick-link"><b>Shop</b><span>Woodcutter heroes and Relics</span></RouterLink>
      <RouterLink to="/codex" class="quick-link"><b>Codex</b><span>Woodcutter discoveries and feats</span></RouterLink>
      <RouterLink to="/leaderboard" class="quick-link"><b>Leaderboard</b><span>Top scores in every game</span></RouterLink>
    </div>
  </nav>
</template>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 24px;
}
.hero-title {
  margin: 0;
  font-family: var(--font-pixel);
  font-size: clamp(24px, 7vw, 40px);
  line-height: 1.2;
  text-shadow: 4px 4px 0 #000;
}
.hero-title span {
  color: var(--primary);
}
.hero-tagline {
  margin: 14px 0 0;
  font-family: var(--font-pixel);
  font-size: clamp(10px, 2.8vw, 13px);
  color: var(--secondary);
}
.hero-hello {
  margin: 14px 0;
  color: var(--muted);
}
.section-title {
  margin: 36px 0 14px;
  font-family: var(--font-pixel);
  font-size: 13px;
  font-weight: 400;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(240px, calc(50% - 7px)), 1fr));
  gap: 14px;
}
.soon,
.quick {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(200px, calc(50% - 6px)), 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.soon li {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px;
  font-size: 0.85rem;
  color: var(--muted);
  border: 2px dashed var(--surface-elevated);
}
.soon b,
.quick-link b {
  font-family: var(--font-pixel);
  font-size: 11px;
  font-weight: 400;
}
.soon small {
  font-size: 0.8rem;
}
.quick-link {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 64px;
  padding: 14px;
  font-size: 0.8rem;
  color: var(--muted);
  text-decoration: none;
  background: var(--surface);
  border: 2px solid var(--surface-elevated);
  box-shadow: 4px 4px 0 #000;
}
.quick-link b {
  color: var(--secondary);
}
@media (min-width: 720px) {
  .shelf {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    gap: 24px;
  }
  .shelf .soon {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 719px) {
  /* Bowl on top, then the name, so the game cards start on the first screen. */
  .hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    text-align: center;
  }
  .hero-bowl {
    order: -1;
    max-width: 300px;
  }
  .hero-tagline {
    margin-top: 10px;
  }
  .hero-hello {
    margin: 8px 0 10px;
    font-size: 0.85rem;
  }
  .section-title {
    margin-top: 24px;
  }
}
/* Short phones (e.g. iPhone SE): keep the first game cards on screen. */
@media (max-width: 719px) and (max-height: 700px) {
  .hero-bowl {
    max-width: 210px;
  }
  .hero-hello {
    display: none;
  }
}
</style>
