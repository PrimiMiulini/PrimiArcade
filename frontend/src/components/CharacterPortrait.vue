<!-- A character's woodcutter sprite drawn as SVG pixels, for menus and pickers. -->
<script setup lang="ts">
import { computed } from 'vue'
import { characterPalette, PLAYER_IDLE } from '@/games/woodcutter/art/sprites'
import { getCharacter } from '@/games/woodcutter/config/characters'

const props = defineProps<{ id: string; size?: number }>()

const pixels = computed(() => {
  const palette = characterPalette(getCharacter(props.id))
  const out: { x: number; y: number; fill: string }[] = []
  PLAYER_IDLE.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = palette[row[x]!]
      if (c !== undefined) out.push({ x, y, fill: `#${c.toString(16).padStart(6, '0')}` })
    }
  })
  return out
})
</script>

<template>
  <svg
    :width="(size ?? 32) * 0.8"
    :height="size ?? 32"
    viewBox="0 0 16 20"
    shape-rendering="crispEdges"
    aria-hidden="true"
  >
    <rect v-for="(p, i) in pixels" :key="i" :x="p.x" :y="p.y" width="1" height="1" :fill="p.fill" />
  </svg>
</template>
