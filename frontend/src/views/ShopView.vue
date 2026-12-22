<script setup lang="ts">
import { computed, ref } from 'vue'
import CharacterPortrait from '@/components/CharacterPortrait.vue'
import PixelButton from '@/components/PixelButton.vue'
import WalletBar from '@/components/WalletBar.vue'
import { playSfx, unlockAudio } from '@/app/services/sfx'
import type { CharacterId } from '@/games/woodcutter/config/characters'
import { RELICS, type RelicDef } from '@/games/woodcutter/config/relics'
import { describeEffect } from '@/games/woodcutter/core/effects'
import { buyCharacter, buyRelic, progress, shopCharacters, type BuyResult } from '@/games/woodcutter/progress'

const tab = ref<'characters' | 'relics'>('characters')
/** Item waiting for the second "Confirm" tap. */
const confirming = ref<string | null>(null)
const message = ref<{ kind: 'ok' | 'error'; text: string } | null>(null)

const shopRelics = computed(() => RELICS.filter((r) => r.source.kind === 'shop'))
const achievementRelics = computed(() => RELICS.filter((r) => r.source.kind === 'achievement'))

const REASONS = { owned: 'You already own this.', 'not-for-sale': "This item isn't for sale.", 'not-enough-soul': 'Not enough Soul yet.' }

function report(name: string, result: BuyResult) {
  confirming.value = null
  if (result.ok) {
    playSfx('record')
    const extra = result.achievements.map((a) => ` Achievement: ${a.name}!`).join('')
    message.value = { kind: 'ok', text: `${name} unlocked.${extra}` }
  } else {
    message.value = { kind: 'error', text: REASONS[result.reason] }
  }
}

function ask(key: string) {
  unlockAudio()
  playSfx('click')
  message.value = null
  confirming.value = key
}

function confirmCharacter(id: CharacterId, name: string) {
  report(name, buyCharacter(id))
}

function confirmRelic(id: string, name: string) {
  report(name, buyRelic(id))
}

const price = (r: RelicDef) => (r.source.kind === 'shop' ? r.source.priceSoul : 0)

const effects = (list: readonly Parameters<typeof describeEffect>[0][]) => list.map(describeEffect).join(', ')
</script>

<template>
  <section class="page">
    <nav class="crumbs" aria-label="Woodcutter">
      <RouterLink to="/play/woodcutter">◀ Woodcutter</RouterLink>
      <RouterLink to="/woodcutter/codex">Codex ▶</RouterLink>
    </nav>
    <div class="head">
      <h1 class="page-title">Shop</h1>
      <WalletBar />
    </div>
    <p class="intro">Spend Soul on new characters and Relics for Woodcutter. Soul comes from score milestones, mastery and achievements in that game.</p>

    <div class="tabs" role="tablist">
      <button type="button" role="tab" class="tab" :aria-selected="tab === 'characters'" @click="tab = 'characters'">Characters</button>
      <button type="button" role="tab" class="tab" :aria-selected="tab === 'relics'" @click="tab = 'relics'">Relics</button>
    </div>

    <p v-if="message" class="message" :class="`message--${message.kind}`" role="status">{{ message.text }}</p>

    <ul v-if="tab === 'characters'" class="items">
      <li v-for="c in shopCharacters" :key="c.id" class="item">
        <div class="portrait"><CharacterPortrait :id="c.id" :size="44" /></div>
        <div class="body">
          <p class="name">{{ c.name }} <span class="role">{{ c.role }}</span></p>
          <p class="line"><b>{{ c.passive.name }}</b> {{ c.passive.description }}</p>
          <p class="line"><b>{{ c.active.name }}</b> {{ effects(c.active.effects) }}</p>
          <p class="line"><b>{{ c.ultimate.name }}</b> {{ effects(c.ultimate.effects) }}</p>
        </div>
        <div class="buy">
          <span v-if="progress.ownedCharacters.includes(c.id)" class="owned">Owned</span>
          <template v-else-if="confirming === c.id">
            <PixelButton variant="secondary" @click="confirmCharacter(c.id, c.name)">Confirm</PixelButton>
            <button type="button" class="cancel" @click="confirming = null">Cancel</button>
          </template>
          <span v-else-if="progress.soul < c.priceSoul" class="short">{{ c.priceSoul }} Soul · need {{ c.priceSoul - progress.soul }} more</span>
          <PixelButton v-else :aria-label="`Buy ${c.name} for ${c.priceSoul} Soul`" @click="ask(c.id)">{{ c.priceSoul }} Soul</PixelButton>
        </div>
      </li>
    </ul>

    <template v-else>
      <ul class="items">
        <li v-for="r in shopRelics" :key="r.id" class="item item--relic">
          <div class="body">
            <p class="name">{{ r.name }}</p>
            <p class="line">{{ r.description }}</p>
          </div>
          <div class="buy">
            <span v-if="progress.ownedRelics.includes(r.id)" class="owned">Owned</span>
            <template v-else-if="confirming === r.id">
              <PixelButton variant="secondary" @click="confirmRelic(r.id, r.name)">Confirm</PixelButton>
              <button type="button" class="cancel" @click="confirming = null">Cancel</button>
            </template>
            <span v-else-if="progress.soul < price(r)" class="short">{{ price(r) }} Soul · need {{ price(r) - progress.soul }} more</span>
            <PixelButton v-else :aria-label="`Buy ${r.name} for ${price(r)} Soul`" @click="ask(r.id)">{{ price(r) }} Soul</PixelButton>
          </div>
        </li>
      </ul>
      <h2 class="sub">Earned through achievements</h2>
      <ul class="items">
        <li v-for="r in achievementRelics" :key="r.id" class="item item--relic">
          <div class="body">
            <p class="name">{{ r.name }}</p>
            <p class="line">{{ r.description }}</p>
          </div>
          <div class="buy">
            <span v-if="progress.ownedRelics.includes(r.id)" class="owned">Owned</span>
            <span v-else class="hint">{{ r.source.kind === 'achievement' ? r.source.hint : '' }}</span>
          </div>
        </li>
      </ul>
    </template>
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
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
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
  margin: 12px 0 16px;
}
.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-bottom: 12px;
}
.tab {
  min-height: 44px;
  font-family: var(--font-pixel);
  font-size: 10px;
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
.message {
  padding: 10px 12px;
  margin: 0 0 12px;
  font-size: 0.85rem;
  border-left: 4px solid;
  background: var(--surface);
}
.message--ok {
  border-color: var(--secondary);
}
.message--error {
  border-color: var(--danger);
}
.items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.item {
  display: grid;
  grid-template-columns: 56px 1fr;
  grid-template-areas: 'portrait body' 'buy buy';
  gap: 8px 12px;
  padding: 12px;
  background: var(--surface);
  border: 2px solid var(--surface-elevated);
}
.item--relic {
  grid-template-columns: 1fr;
  grid-template-areas: 'body' 'buy';
}
.portrait {
  grid-area: portrait;
  display: grid;
  place-items: center;
  background: var(--bg);
  height: 64px;
}
.body {
  grid-area: body;
  min-width: 0;
}
.buy {
  grid-area: buy;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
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
.line {
  margin: 2px 0;
  font-size: 0.78rem;
  color: var(--muted);
}
.line b {
  color: var(--secondary);
  font-weight: 600;
}
.owned {
  font-family: var(--font-pixel);
  font-size: 9px;
  color: var(--secondary);
}
.short {
  font-family: var(--font-pixel);
  font-size: 9px;
  color: var(--muted);
  padding: 10px 0;
}
.hint {
  font-size: 0.78rem;
  color: var(--soul);
}
.cancel {
  background: none;
  border: none;
  color: var(--muted);
  text-decoration: underline;
  cursor: pointer;
  min-height: 44px;
}
.sub {
  font-family: var(--font-pixel);
  font-size: 11px;
  color: var(--muted);
  margin: 24px 0 10px;
}
@media (min-width: 720px) {
  .item {
    grid-template-columns: 64px 1fr auto;
    grid-template-areas: 'portrait body buy';
  }
  .item--relic {
    grid-template-columns: 1fr auto;
    grid-template-areas: 'body buy';
  }
}
</style>
