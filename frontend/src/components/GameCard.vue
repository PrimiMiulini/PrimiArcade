<!-- One game in the lobby: a drawn poster, the player's best and a Play label. The whole card is the link. -->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { formatCount } from '@/app/services/format'
import type { GameMeta } from '@/games/registry'

const props = defineProps<{ game: GameMeta }>()
const canvas = ref<HTMLCanvasElement | null>(null)
const best = props.game.best()

onMounted(async () => {
  const draw = await props.game.poster()
  const ctx = canvas.value?.getContext('2d')
  if (ctx) draw(ctx)
})
</script>

<template>
  <RouterLink :to="game.route" class="card" :aria-label="`Play ${game.name}`">
    <canvas ref="canvas" class="poster" width="240" height="300" aria-hidden="true"></canvas>
    <span class="body">
      <span class="name">{{ game.name }}</span>
      <span class="tagline">{{ game.tagline }}</span>
      <span class="best">
        <template v-if="best"
          >{{ best.label }} <b>{{ formatCount(best.value) }}</b></template
        >
        <template v-else>New for you</template>
      </span>
    </span>
    <span class="play" aria-hidden="true">▶ Play</span>
  </RouterLink>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  color: var(--text);
  text-decoration: none;
  background: var(--surface);
  border: 4px solid var(--surface-elevated);
  box-shadow: 5px 5px 0 #000;
}
.card:hover,
.card:focus-visible {
  border-color: var(--primary);
}
.card:active {
  transform: translate(3px, 3px);
  box-shadow: 2px 2px 0 #000;
}
.poster {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 5;
  background: var(--shade);
  image-rendering: pixelated;
}
.body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 10px;
}
.name {
  font-family: var(--font-pixel);
  font-size: clamp(11px, 3.2vw, 15px);
  line-height: 1.4;
  color: var(--primary);
}
.tagline {
  font-size: 0.8rem;
  line-height: 1.4;
}
.best {
  margin-top: auto;
  font-size: 0.8rem;
  color: var(--muted);
}
.best b {
  font-family: var(--font-pixel);
  font-size: 11px;
  font-weight: 400;
  color: var(--secondary);
}
.play {
  display: grid;
  place-items: center;
  min-height: 48px;
  font-family: var(--font-pixel);
  font-size: 12px;
  color: var(--bg);
  background: var(--primary);
  box-shadow: inset 0 -5px 0 var(--primary-shade);
}
</style>
