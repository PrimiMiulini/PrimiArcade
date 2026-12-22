<!-- The lobby picture: a bowl full of games. The things inside bob gently unless motion is reduced. -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { settings } from '@/app/services/settings'

const canvas = ref<HTMLCanvasElement | null>(null)
let timer: number | undefined

onMounted(async () => {
  const { BOWL_HEIGHT, BOWL_WIDTH, drawBowl } = await import('@/games/shared/bowl')
  const el = canvas.value
  const ctx = el?.getContext('2d')
  if (!el || !ctx) return
  el.width = BOWL_WIDTH
  el.height = BOWL_HEIGHT
  let t = 0
  drawBowl(ctx, t)
  timer = window.setInterval(() => {
    if (settings.reducedMotion || document.hidden) return
    t += 0.1
    drawBowl(ctx, t)
  }, 100)
})
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<template>
  <canvas ref="canvas" class="bowl" width="240" height="132" role="img" aria-label="A bowl filled with arcade games"></canvas>
</template>

<style scoped>
.bowl {
  display: block;
  width: 100%;
  max-width: 480px;
  aspect-ratio: 240 / 132;
  margin: 0 auto;
  image-rendering: pixelated;
}
</style>
