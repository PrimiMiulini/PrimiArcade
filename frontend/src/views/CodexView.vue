<script setup lang="ts">
import { computed, ref } from 'vue'
import CharacterPortrait from '@/components/CharacterPortrait.vue'
import { formatCount, formatDuration } from '@/app/services/format'
import { ACHIEVEMENTS } from '@/games/woodcutter/config/achievements'
import { BLESSINGS, RARITIES } from '@/games/woodcutter/config/blessings'
import { CHARACTERS, getCharacter } from '@/games/woodcutter/config/characters'
import { RELICS, getRelic } from '@/games/woodcutter/config/relics'
import { describeEffect } from '@/games/woodcutter/core/effects'
import { masteryLevel, nextMasteryAt } from '@/games/woodcutter/core/economy'
import { progress } from '@/games/woodcutter/progress'
import { loadRecords } from '@/games/woodcutter/records'

type Tab = 'characters' | 'blessings' | 'relics' | 'achievements' | 'chronicle'
const TABS: { id: Tab; label: string }[] = [
  { id: 'characters', label: 'Heroes' },
  { id: 'blessings', label: 'Blessings' },
  { id: 'relics', label: 'Relics' },
  { id: 'achievements', label: 'Feats' },
  { id: 'chronicle', label: 'Chronicle' },
]
const tab = ref<Tab>('characters')
const records = loadRecords()

const blessingsByRarity = computed(() => RARITIES.map((r) => ({ rarity: r, items: BLESSINGS.filter((b) => b.rarity === r) })))
const discovered = (id: string) => progress.discoveredBlessings.includes(id)
const unlockedCount = computed(() => Object.keys(progress.achievements).length)

const effects = (list: readonly Parameters<typeof describeEffect>[0][]) => list.map(describeEffect).join(', ')
const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const dateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const rewardText = (a: (typeof ACHIEVEMENTS)[number]) =>
  [a.reward.soul ? `${a.reward.soul} Soul` : '', a.reward.gold ? `${a.reward.gold} Gold` : '', a.reward.relicId ? `Relic: ${getRelic(a.reward.relicId)?.name}` : '']
    .filter(Boolean)
    .join(' · ')
</script>

<template>
  <section class="page">
    <nav class="crumbs" aria-label="Woodcutter">
      <RouterLink to="/play/woodcutter">◀ Woodcutter</RouterLink>
      <RouterLink to="/woodcutter/shop">Shop ▶</RouterLink>
    </nav>
    <h1 class="page-title">Codex</h1>
    <p class="intro">Everything you have met in Woodcutter's Forgotten Woods.</p>

    <div class="tabs" role="tablist">
      <button v-for="t in TABS" :key="t.id" type="button" role="tab" class="tab" :aria-selected="tab === t.id" @click="tab = t.id">
        {{ t.label }}
      </button>
    </div>

    <ul v-if="tab === 'characters'" class="list">
      <li v-for="c in CHARACTERS" :key="c.id" class="entry" :class="{ locked: !progress.ownedCharacters.includes(c.id) }">
        <div class="portrait"><CharacterPortrait :id="c.id" :size="40" /></div>
        <div>
          <p class="name">{{ c.name }} <span class="tag">{{ c.role }}</span></p>
          <p class="line"><b>{{ c.passive.name }}</b> {{ c.passive.description }}</p>
          <p class="line"><b>{{ c.active.name }}</b> {{ effects(c.active.effects) }} · {{ c.active.cooldownMs / 1000 }}s</p>
          <p class="line"><b>{{ c.ultimate.name }}</b> {{ effects(c.ultimate.effects) }} · {{ c.ultimate.chargeChops }} chops</p>
          <p class="meta">
            <template v-if="progress.ownedCharacters.includes(c.id)">
              Mastery {{ masteryLevel(progress.mastery[c.id] ?? 0) }} · {{ formatCount(progress.mastery[c.id] ?? 0) }} chops
              <template v-if="nextMasteryAt(progress.mastery[c.id] ?? 0) !== null"> (next at {{ formatCount(nextMasteryAt(progress.mastery[c.id] ?? 0)!) }})</template>
            </template>
            <template v-else>Locked · {{ c.priceSoul }} Soul in the Shop</template>
          </p>
        </div>
      </li>
    </ul>

    <div v-else-if="tab === 'blessings'">
      <p class="count">{{ progress.discoveredBlessings.length }} / {{ BLESSINGS.length }} discovered</p>
      <section v-for="group in blessingsByRarity" :key="group.rarity" class="group">
        <h2 class="group-title" :class="`r-${group.rarity}`">{{ group.rarity }}</h2>
        <ul class="list">
          <li v-for="b in group.items" :key="b.id" class="entry entry--plain" :class="{ locked: !discovered(b.id) }">
            <template v-if="discovered(b.id)">
              <p class="name">{{ b.name }} <span v-if="b.maxStacks > 1" class="tag">up to x{{ b.maxStacks }}</span></p>
              <p class="line">{{ b.description }}</p>
            </template>
            <template v-else>
              <p class="name">???</p>
              <p class="line">Take this Blessing in a run to reveal it.</p>
            </template>
          </li>
        </ul>
      </section>
    </div>

    <ul v-else-if="tab === 'relics'" class="list">
      <li v-for="r in RELICS" :key="r.id" class="entry entry--plain" :class="{ locked: !progress.ownedRelics.includes(r.id) }">
        <p class="name">{{ r.name }} <span v-if="progress.ownedRelics.includes(r.id)" class="tag owned">Owned</span></p>
        <p class="line">{{ r.description }}</p>
        <p class="meta">{{ r.source.kind === 'shop' ? `Shop · ${r.source.priceSoul} Soul` : `Achievement · ${r.source.hint}` }}</p>
      </li>
    </ul>

    <div v-else-if="tab === 'achievements'">
      <p class="count">{{ unlockedCount }} / {{ ACHIEVEMENTS.length }} unlocked</p>
      <ul class="list">
        <li v-for="a in ACHIEVEMENTS" :key="a.id" class="entry entry--plain" :class="{ locked: !progress.achievements[a.id] }">
          <p class="name">{{ progress.achievements[a.id] ? '★' : '☆' }} {{ a.name }}</p>
          <p class="line">{{ a.description }}</p>
          <p class="meta">
            Reward: {{ rewardText(a) }}
            <template v-if="progress.achievements[a.id]"> · unlocked {{ date(progress.achievements[a.id]!) }}</template>
          </p>
        </li>
      </ul>
    </div>

    <div v-else>
      <p v-if="records.recentRuns.length === 0" class="count">No runs yet. Your last {{ 20 }} runs will be written here.</p>
      <ol v-else class="chronicle">
        <li v-for="(run, i) in records.recentRuns" :key="run.playedAt + i" class="run">
          <span class="run-score">{{ formatCount(run.score) }}</span>
          <span class="run-who">{{ run.characterId ? getCharacter(run.characterId).name : '—' }}</span>
          <span class="run-detail">
            {{ formatCount(run.chops) }} chops · x{{ run.maxCombo }} · stage {{ run.stage }} · {{ formatDuration(run.durationMs) }} ·
            {{ run.endReason === 'timeout' ? 'time ran out' : 'hit a branch' }}
          </span>
          <span class="run-when">{{ dateTime(run.playedAt) }}</span>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.crumbs {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}
.crumbs a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-family: var(--font-pixel);
  font-size: 10px;
  color: var(--secondary);
  text-decoration: none;
}
.page {
  max-width: 720px;
  margin: 0 auto;
}
.page-title {
  font-family: var(--font-pixel);
  font-size: 20px;
  color: var(--primary);
  margin: 0;
}
.intro {
  color: var(--muted);
  font-size: 0.85rem;
  margin: 10px 0 16px;
}
.tabs {
  display: flex;
  overflow-x: auto;
  gap: 4px;
  margin-bottom: 14px;
  scrollbar-width: none;
}
.tab {
  flex: 1 0 auto;
  min-height: 44px;
  padding: 0 12px;
  font-family: var(--font-pixel);
  font-size: 9px;
  color: var(--muted);
  background: var(--surface);
  border: none;
  border-bottom: 3px solid var(--surface-elevated);
  cursor: pointer;
}
.tab[aria-selected='true'] {
  color: var(--primary);
  border-bottom-color: var(--primary);
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.entry {
  display: grid;
  grid-template-columns: 52px 1fr;
  gap: 12px;
  padding: 12px;
  background: var(--surface);
  border: 2px solid var(--surface-elevated);
}
.entry--plain {
  display: block;
}
.entry.locked {
  opacity: 0.55;
}
.entry.locked .portrait :deep(svg) {
  filter: grayscale(1);
}
.portrait {
  display: grid;
  place-items: center;
  background: var(--bg);
  height: 60px;
}
.name {
  margin: 0 0 4px;
  font-family: var(--font-pixel);
  font-size: 10px;
  line-height: 1.5;
  color: var(--primary);
}
.tag {
  font-family: var(--font-body);
  font-size: 0.7rem;
  color: var(--muted);
  margin-left: 4px;
}
.tag.owned {
  color: var(--secondary);
}
.line {
  margin: 2px 0;
  font-size: 0.8rem;
  color: var(--text);
}
.line b {
  color: var(--secondary);
  font-weight: 600;
}
.meta {
  margin: 6px 0 0;
  font-size: 0.72rem;
  color: var(--muted);
}
.count {
  color: var(--muted);
  font-size: 0.85rem;
  margin: 0 0 12px;
}
.group {
  margin-bottom: 16px;
}
.group-title {
  font-family: var(--font-pixel);
  font-size: 10px;
  text-transform: uppercase;
  margin: 0 0 8px;
}
.r-common {
  color: var(--text);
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
.chronicle {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
}
.run {
  display: grid;
  grid-template-columns: auto 1fr auto;
  grid-template-areas: 'score who when' 'detail detail detail';
  gap: 2px 10px;
  align-items: baseline;
  padding: 10px 12px;
  background: var(--surface);
  border-left: 4px solid var(--primary-shade);
}
.run-score {
  grid-area: score;
  font-family: var(--font-pixel);
  font-size: 13px;
  color: var(--primary);
}
.run-who {
  grid-area: who;
  font-weight: 600;
}
.run-when {
  grid-area: when;
  font-size: 0.7rem;
  color: var(--muted);
}
.run-detail {
  grid-area: detail;
  font-size: 0.75rem;
  color: var(--muted);
}
</style>
