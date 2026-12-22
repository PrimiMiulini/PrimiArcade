import { box, disc, layer, lcg, line, poly, sky, type Ctx } from '@/games/shared/pixel'
import { PALETTE, PLAYER_CHOP } from './sprites'

const W = 240
const H = 300

/** One row of pine trees standing on `ground`. */
function pines(g: Ctx, ground: number, height: number, gap: number, color: string, light: string, seed: number): void {
  const r = lcg(seed)
  for (let x = -gap / 2; x < W + gap; x += gap) {
    const cx = x + (r() - 0.5) * gap * 0.5
    const h = height * (0.7 + r() * 0.45)
    const w = h * 0.36
    for (let i = 0; i < 4; i++) {
      const top = ground - h + (h * i) / 5
      const half = (w * (i + 1.6)) / 5
      poly(g, color, [
        [cx, top],
        [cx - half, top + h * 0.34],
        [cx + half, top + h * 0.34],
      ])
      poly(g, light, [
        [cx, top],
        [cx - half, top + h * 0.34],
        [cx - half * 0.35, top + h * 0.3],
      ])
    }
  }
  box(g, color, 0, ground - 3, W, H)
}

function leaves(g: Ctx, x: number, y: number, size: number, seed: number): void {
  const r = lcg(seed)
  const spots = Array.from({ length: 14 }, () => [(r() - 0.5) * size * 1.7, (r() - 0.5) * size * 0.8, size * (0.26 + r() * 0.16)] as const)
  ;['#134536', '#237a52', '#4cb06a'].forEach((color, i) => {
    for (const [dx, dy, s] of spots) disc(g, color, x + dx - i * 2, y + dy - i * 3, s * (1 - i * 0.24))
  })
}

/** Lobby card picture (240x300): the lumberjack mid-swing under a full moon. */
export function drawWoodcutterPoster(c: Ctx): void {
  c.drawImage(
    sky(
      W,
      H,
      [
        [0, '#141c44'],
        [0.45, '#2f3a7c'],
        [0.75, '#7a5a9c'],
        [1, '#d98a7a'],
      ],
      [[58, 72, 110, '#f7e3b0', 0.55]],
    ),
    0,
    0,
  )
  const r = lcg(12)
  for (let i = 0; i < 50; i++) box(c, r() > 0.7 ? '#ffffff' : '#a9b8ea', r() * W, r() * 150, 1, 1)
  disc(c, '#f7e9bd', 58, 72, 25)
  disc(c, '#fffbe6', 56, 70, 21)
  disc(c, '#e6d3a0', 50, 66, 4)
  disc(c, '#e6d3a0', 64, 80, 5, 4)

  c.drawImage(
    layer(W, H, (g) => {
      pines(g, 232, 92, 26, '#3f4a86', '#5a62a0', 3)
      pines(g, 250, 100, 34, '#264a68', '#38678a', 9)
      pines(g, 268, 88, 44, '#17394a', '#25566a', 21)
      box(g, '#2c5a3c', 0, 262, W, 40)
      box(g, '#4b9052', 0, 260, W, 4)
      for (let i = 0; i < 46; i++) box(g, i % 2 ? '#4b9052' : '#1f4530', r() * W, 266 + r() * 32, 3, 1)
    }),
    0,
    0,
  )

  c.drawImage(
    layer(W, H, (g) => {
      // Branches first, so the trunk covers where they join.
      line(g, '#3a2320', 13, [
        [160, 92],
        [222, 74],
      ])
      line(g, '#8a5a33', 8, [
        [160, 91],
        [222, 73],
      ])
      leaves(g, 216, 64, 30, 5)
      line(g, '#3a2320', 12, [
        [140, 34],
        [86, 22],
      ])
      line(g, '#8a5a33', 7, [
        [140, 33],
        [86, 21],
      ])
      leaves(g, 88, 12, 26, 8)
      poly(g, '#3a2320', [
        [119, 0],
        [177, 0],
        [178, 240],
        [194, 272],
        [104, 272],
        [118, 240],
      ])
      poly(g, '#8a5a33', [
        [122, 0],
        [174, 0],
        [175, 240],
        [188, 269],
        [110, 269],
        [121, 240],
      ])
      poly(g, '#b57c48', [
        [122, 0],
        [133, 0],
        [132, 240],
        [122, 269],
        [110, 269],
        [121, 240],
      ])
      poly(g, '#5e3a22', [
        [163, 0],
        [174, 0],
        [175, 240],
        [188, 269],
        [172, 269],
        [164, 240],
      ])
      for (let i = 0; i < 44; i++) {
        const x = 126 + r() * 40
        const y = r() * 250
        box(g, i % 3 ? '#6e4529' : '#c48c55', x, y, 2, 6 + r() * 10)
      }
      disc(g, '#3a2320', 150, 132, 8, 10)
      disc(g, '#6e4529', 150, 132, 5, 7)
      disc(g, '#3a2320', 150, 132, 2, 3)
      // The notch the axe has made.
      poly(g, '#3a2320', [
        [118, 206],
        [146, 219],
        [118, 234],
      ])
      poly(g, '#f0c27a', [
        [118, 210],
        [141, 219],
        [118, 230],
      ])
    }),
    0,
    0,
  )

  const scale = 5
  PLAYER_CHOP.forEach((row, y) => {
    ;[...row].forEach((key, x) => {
      const color = PALETTE[key]
      if (color !== undefined) box(c, `#${color.toString(16).padStart(6, '0')}`, 48 + x * scale, 169 + y * scale, scale, scale)
    })
  })
  for (const [x, y, s] of [
    [134, 196, 5],
    [146, 186, 4],
    [128, 178, 4],
    [152, 204, 3],
    [138, 170, 3],
  ] as const)
    box(c, x % 4 ? '#f0c27a' : '#b57c48', x, y, s, s)
}
