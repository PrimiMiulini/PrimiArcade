import { box, disc, layer, line, poly, type Ctx } from '@/games/shared/pixel'
import { snap, W } from './size'
/* Crane */
const JIB = layer(W + 20, 18, (g) => {
  box(g, '#4a3a2f', 0, 1, W + 20, 4)
  box(g, '#ffc23a', 0, 2, W + 20, 2)
  box(g, '#4a3a2f', 0, 13, W + 20, 4)
  box(g, '#e89a24', 0, 14, W + 20, 2)
  for (let i = -6; i < W + 20; i += 14) {
    line(g, '#4a3a2f', 3, [
      [i, 14],
      [i + 7, 4],
      [i + 14, 14],
    ])
    line(g, '#ffc23a', 1.5, [
      [i, 14],
      [i + 7, 4],
      [i + 14, 14],
    ])
  }
})
const TROL = layer(26, 12, (g) => {
  box(g, '#3a2c42', 1, 2, 24, 8)
  box(g, '#e8504f', 2, 3, 22, 5)
  box(g, '#ff8f7a', 2, 3, 22, 2)
  disc(g, '#3a2c42', 6, 10, 2)
  disc(g, '#3a2c42', 20, 10, 2)
})
const HOOK = layer(20, 22, (g) => {
  box(g, '#3a2c42', 3, 0, 14, 12)
  box(g, '#ffc23a', 4, 1, 12, 10)
  poly(g, '#3a2c42', [
    [4, 8],
    [11, 1],
    [15, 1],
    [5, 11],
    [4, 11],
  ])
  poly(g, '#3a2c42', [
    [12, 11],
    [16, 7],
    [16, 11],
  ])
  g.strokeStyle = '#3a2c42'
  g.lineWidth = 4
  g.beginPath()
  g.arc(10, 16, 3.4, -1.4, 2.6)
  g.stroke()
  g.strokeStyle = '#c8d2e4'
  g.lineWidth = 2
  g.stroke()
})
const JY = 46
export const drawJib = (c: Ctx) => c.drawImage(JIB, -10, JY)

/** Draws the trolley and hook, and the slings when a floor hangs from it. */
export function drawCrane(c: Ctx, tx: number, hy: number, cur: { x: number; y: number; width: number } | null): void {
  tx = snap(tx)
  hy = snap(hy)
  line(c, '#2f2838', 1.3, [
    [tx - 5, JY + 20],
    [tx - 3, hy],
  ])
  line(c, '#2f2838', 1.3, [
    [tx + 5, JY + 20],
    [tx + 3, hy],
  ])
  if (cur) {
    const y = cur.y + 1,
      a = cur.x + 4,
      b = cur.x + cur.width - 4
    for (const x of [a, b]) {
      line(c, '#2f2838', 2.6, [
        [tx, hy + 19],
        [x, y],
      ])
      line(c, '#e8d9b0', 1, [
        [tx, hy + 19],
        [x, y],
      ])
    }
  }
  c.drawImage(TROL, tx - 13, JY + 11)
  c.drawImage(HOOK, tx - 10, hy - 1)
  if (cur)
    for (const x of [cur.x + 2, cur.x + cur.width - 6]) {
      c.fillStyle = '#3a2c42'
      c.fillRect(snap(x), snap(cur.y) - 2, 5, 4)
      c.fillStyle = '#ffc23a'
      c.fillRect(snap(x) + 1, snap(cur.y) - 1, 3, 2)
    }
}
