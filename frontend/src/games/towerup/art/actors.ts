import { box, disc, layer, line, poly, TAU, type Ctx } from '@/games/shared/pixel'
import { W } from './size'
export type ActorKind = 'bird' | 'blue' | 'butterfly' | 'balloon' | 'plane' | 'heli' | 'sat' | 'ufo' | 'astro' | 'car' | 'alien'
/** Something passing by in the background. */
export interface Actor {
  kind: ActorKind
  x: number
  y: number
  /** 1 flies right, -1 flies left. */
  dir: 1 | -1
  /** Age in seconds. */
  t: number
  /** UFO light beam. */
  beam?: boolean
  /** Alien look, 0 to 2. */
  species?: number
  /** Seconds since an alien got its shock. */
  shock?: number
}
/* Sprites are drawn once when the game loads; animated ones have several frames. */
const spr = (w: number, h: number, fn: (g: Ctx, frame: number) => void, ...n: number[]) => n.map((a) => layer(w, h, (g) => fn(g, a)))
const BIRD = (c: [string, string]) =>
  spr(
    18,
    14,
    (g, a) => {
      line(g, c[1], 2.6, [
        [9, 8],
        [5, 8 - a * 0.7],
        [1, 8 - a],
      ])
      line(g, c[0], 2.6, [
        [9, 8],
        [12, 8 - a * 0.8],
        [16, 7 - a],
      ])
      disc(g, c[0], 9, 8.5, 4.2, 2.5)
      disc(g, c[0], 13, 7.5, 2)
      box(g, '#ffb03a', 15, 7, 2, 1)
      box(g, '#222', 13, 6, 1, 1)
      poly(g, c[1], [
        [5, 8],
        [1, 7],
        [2, 10],
      ])
    },
    5,
    2,
    -3,
    2,
  )
const SPR: Record<Exclude<ActorKind, 'alien'>, HTMLCanvasElement[]> = {
  bird: BIRD(['#ffffff', '#b8c8dc']),
  blue: BIRD(['#3f6fc0', '#2a4a8a']),
  butterfly: spr(
    10,
    9,
    (g, a) => {
      disc(g, '#ff8f3a', 5 - a, 3, a, 2.6)
      disc(g, '#ffc05a', 5 + a, 3, a, 2.6)
      disc(g, '#ff8f3a', 5 - a * 0.7, 6.5, a * 0.7, 1.8)
      disc(g, '#ffc05a', 5 + a * 0.7, 6.5, a * 0.7, 1.8)
      box(g, '#3a2c42', 4, 1, 2, 7)
    },
    2.8,
    1.4,
  ),
  balloon: spr(
    36,
    54,
    (g) => {
      const C = ['#e8504f', '#ffd25e', '#e8504f', '#ffd25e', '#e8504f']
      C.forEach((c, i) => disc(g, c, 18, 18, 17 - i * 3.8, 18))
      disc(g, '#ffb0a0', 11, 11, 3, 5)
      line(g, '#6b4a3a', 1.2, [
        [8, 33],
        [13, 43],
      ])
      line(g, '#6b4a3a', 1.2, [
        [28, 33],
        [23, 43],
      ])
      box(g, '#a8683f', 12, 42, 12, 9)
      box(g, '#d08c58', 12, 42, 12, 3)
    },
    0,
  ),
  plane: spr(
    58,
    24,
    (g) => {
      poly(g, '#d8e2f0', [
        [4, 12],
        [0, 1],
        [8, 1],
        [15, 10],
      ])
      disc(g, '#fff', 30, 13, 25, 5.5)
      disc(g, '#c0cce0', 30, 16, 22, 2.6)
      poly(g, '#8fa3c4', [
        [24, 14],
        [38, 14],
        [24, 23],
        [17, 23],
      ])
      for (let i = 0; i < 8; i++) box(g, '#4a8fd0', 15 + i * 4, 11, 2, 2)
      box(g, '#2f5f9a', 49, 10, 4, 3)
      poly(g, '#e8504f', [
        [4, 10],
        [0, 1],
        [8, 1],
        [11, 7],
      ])
    },
    0,
  ),
  heli: spr(
    46,
    26,
    (g, a) => {
      box(g, '#4a5568', 23 - a, 2, a * 2, 2)
      box(g, '#4a5568', 22, 3, 2, 5)
      disc(g, '#ffb03a', 24, 14, 12, 7.5)
      disc(g, '#ffd873', 22, 11, 8, 3.5)
      disc(g, '#8fdcf5', 30, 12, 5, 4.5)
      poly(g, '#ffb03a', [
        [14, 11],
        [1, 9],
        [1, 12],
        [14, 16],
      ])
      box(g, '#e8504f', 0, 5, 3, 9)
      line(g, '#4a5568', 1.6, [
        [14, 24],
        [35, 24],
      ])
      line(g, '#4a5568', 1.4, [
        [19, 20],
        [18, 24],
      ])
      line(g, '#4a5568', 1.4, [
        [29, 20],
        [30, 24],
      ])
    },
    20,
    8,
  ),
  sat: spr(
    48,
    22,
    (g) => {
      for (const x of [0, 33]) {
        box(g, '#2a4f9a', x, 5, 15, 12)
        box(g, '#5f9ae8', x + 1, 6, 6, 5)
        box(g, '#5f9ae8', x + 8, 6, 6, 5)
        box(g, '#4a7fd0', x + 1, 12, 6, 4)
        box(g, '#4a7fd0', x + 8, 12, 6, 4)
      }
      box(g, '#c0cce0', 15, 10, 18, 2)
      box(g, '#ffd873', 18, 4, 12, 14)
      box(g, '#d89a3a', 26, 4, 4, 14)
      disc(g, '#fff', 24, 3, 5, 2.4)
    },
    0,
  ),
  ufo: spr(
    46,
    26,
    (g, a) => {
      disc(g, '#8ff5e0', 23, 9, 10, 8.5)
      disc(g, '#d8fff5', 20, 6, 4, 3.4)
      disc(g, '#5a6488', 23, 16, 22, 6.6)
      disc(g, '#aab6d4', 23, 14, 22, 5.4)
      disc(g, '#dfe7f7', 18, 12.4, 12, 2)
      for (let i = 0; i < 5; i++) disc(g, (i + a) % 2 ? '#ffe95a' : '#ff5f8f', 7 + i * 8, 16.5 + (i % 4 ? 1.6 : 0), 2)
      disc(g, '#6ff0ff', 23, 22, 6, 2)
    },
    0,
    1,
  ),
  astro: spr(
    24,
    30,
    (g) => {
      box(g, '#9aa5c0', 4, 12, 16, 12)
      disc(g, '#fff', 12, 8, 8)
      disc(g, '#ffb84f', 13, 8, 5.4, 5)
      disc(g, '#ffe9b0', 11, 6, 2)
      box(g, '#fff', 6, 14, 12, 10)
      box(g, '#e8504f', 8, 17, 3, 2)
      box(g, '#4a8fd0', 12, 17, 3, 2)
      line(g, '#fff', 4, [
        [6, 16],
        [2, 11],
      ])
      line(g, '#fff', 4, [
        [18, 16],
        [22, 20],
      ])
      line(g, '#dfe5f2', 4, [
        [9, 24],
        [7, 28],
      ])
      line(g, '#dfe5f2', 4, [
        [15, 24],
        [17, 28],
      ])
    },
    0,
  ),
  car: spr(
    34,
    16,
    (g, a) => {
      disc(g, '#ff5fb8', 17, 9, 16, 4.6)
      disc(g, '#ff9fd8', 14, 7.4, 11, 2)
      disc(g, '#8ff5ff', 18, 5, 8, 4)
      box(g, '#ffe95a', 31, 8, 3, 2)
      disc(g, a ? '#5ef0ff' : '#fff', 3, 11, 3, 2)
      disc(g, '#5ef0c8', 16, 14, 10, 1.4)
    },
    0,
    1,
  ),
}
/* Alien in a saucer: calm or shocked, three species. */
const SPECIES: [string, string, number][] = [
  ['#7ee85a', '#4fb03f', 2],
  ['#c98cff', '#8f55cf', 1],
  ['#ff9f7a', '#d0664f', 3],
]
const AL = SPECIES.map(([c, d, eyes]) =>
  [0, 1].map((sh) =>
    layer(56, 62, (g) => {
      const cy = sh ? 25 : 29
      g.fillStyle = '#bff5ff'
      g.beginPath()
      g.ellipse(28, 34, 20, sh ? 31 : 26, 0, Math.PI, TAU)
      g.fill()
      g.fillStyle = '#8fdcf0'
      g.beginPath()
      g.ellipse(28, 34, 20, sh ? 31 : 26, 0, Math.PI, TAU)
      g.ellipse(28, 34, 17.5, sh ? 28.5 : 23.5, 0, TAU, Math.PI, true)
      g.fill()
      line(g, d, 1.8, [
        [22, cy - 9],
        [sh ? 17 : 19, cy - 17],
      ])
      line(g, d, 1.8, [
        [34, cy - 9],
        [sh ? 39 : 37, cy - 17],
      ])
      disc(g, c, sh ? 17 : 19, cy - 17, 2.2)
      disc(g, c, sh ? 39 : 37, cy - 17, 2.2)
      disc(g, d, 28, cy, 13, 11.5)
      disc(g, c, 27, cy - 1, 12.3, 10.6)
      box(g, c, 23, cy + 6, 10, 10)
      if (sh) {
        line(g, c, 3.4, [
          [18, 36],
          [12, 25],
          [14, 20],
        ])
        line(g, c, 3.4, [
          [38, 36],
          [44, 25],
          [42, 20],
        ])
      }
      const E: number[] = eyes === 1 ? [28] : eyes === 2 ? [22.5, 33.5] : [19.5, 28, 36.5],
        R = (eyes === 1 ? 6.5 : eyes === 2 ? 4.6 : 3.7) * (sh ? 1.2 : 0.92)
      E.forEach((x, i) => {
        const y = cy - 2 - (eyes === 3 && i === 1 ? 3 : 0)
        disc(g, '#2a1f3a', x, y, R + 1)
        disc(g, '#fff', x, y, R)
        disc(g, '#2a1f3a', x + (sh ? 0 : 1.2), y, sh ? 1.3 : R * 0.55)
        if (!sh) box(g, '#fff', x + 1, y - 2, 1, 1)
      })
      if (sh) {
        disc(g, '#2a1f3a', 28, cy + 6.8, 3.4, 4)
        disc(g, '#ff6f8f', 28, cy + 8.6, 2, 1.6)
      } else
        line(g, '#2a1f3a', 1.5, [
          [25, cy + 5.5],
          [28, cy + 6.8],
          [31, cy + 5.5],
        ])
      disc(g, '#3f4670', 28, 43, 27, 9)
      disc(g, '#97a4d0', 28, 40, 27, 7.6)
      disc(g, '#d9e2fa', 21, 37.6, 15, 2.2)
      for (let i = 0; i < 5; i++) disc(g, ['#ffe95a', '#ff5f8f', '#5ef0c8'][i % 3]!, 8 + i * 10, 43.5 + [0, 2.5, 3.2, 2.5, 0][i]!, 2.3)
      disc(g, '#6ff0ff', 28, 52, 8, 2.4)
    }),
  ),
)
const BANG = layer(16, 18, (g) => {
  poly(g, '#2a1f3a', [
    [0, 0],
    [16, 0],
    [16, 13],
    [10, 13],
    [7, 18],
    [6, 13],
    [0, 13],
  ])
  poly(g, '#fff', [
    [1, 1],
    [15, 1],
    [15, 12],
    [9, 12],
    [7, 16],
    [7, 12],
    [1, 12],
  ])
  for (const x of [5, 9]) {
    box(g, '#f0405f', x, 3, 2, 5)
    box(g, '#f0405f', x, 9, 2, 2)
  }
})
const FRAME_RATE: Partial<Record<ActorKind, number>> = { bird: 9, blue: 9, butterfly: 10, heli: 22, ufo: 6, car: 8 }

export function drawActor(c: Ctx, a: Actor): void {
  const f = (n: number) => Math.floor(a.t * n),
    y = a.y
  if (a.kind === 'alien') {
    const i = AL[a.species ?? 0]![a.shock ? 1 : 0]!
    const j = a.shock && a.shock < 1.1 ? (f(30) % 2 ? 1 : -1) : 0
    c.drawImage(i, Math.round(a.x - 28 + j), Math.round(y - 31))
    if (a.shock && a.shock < 1.3) c.drawImage(BANG, Math.round(a.x + (a.x < W / 2 ? 14 : -30)), Math.round(y - 46))
    return
  }
  const S = SPR[a.kind],
    fr = FRAME_RATE[a.kind],
    i = S[fr ? f(fr) % S.length : 0]!
  if (a.kind === 'ufo' && a.beam) {
    c.globalAlpha = 0.28
    poly(c, '#aef9ff', [
      [a.x - 6, y + 10],
      [a.x + 6, y + 10],
      [a.x + 20, y + 80],
      [a.x - 20, y + 80],
    ])
    c.globalAlpha = 1
  }
  c.save()
  c.translate(Math.round(a.x), Math.round(y))
  if (a.dir < 0) c.scale(-1, 1)
  c.drawImage(i, -(i.width >> 1), -(i.height >> 1))
  c.restore()
  if (a.kind === 'plane') {
    c.globalAlpha = 0.6
    for (let q = 0; q < 9; q++) box(c, '#fff', a.x - a.dir * (32 + q * 7), y + 1 + q * 0.1, 6 - q * 0.4, 2)
    c.globalAlpha = 1
  }
}
