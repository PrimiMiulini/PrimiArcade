/* Reusable pieces of scenery: plants, clouds, houses, towers and planets. */
import { box, disc, line, mixColor, poly, type Ctx, type Rand, TAU } from '@/games/shared/pixel'
import { H, W } from './size'
/* Lit cluster used for trees, bushes and clouds; light comes from the upper left. */
export function puff(g: Ctx, x: number, y: number, rx: number, ry: number, cols: readonly string[], r: Rand, n = 9): void {
  const P = Array.from({ length: n }, () => {
    const a = r() * TAU,
      q = Math.sqrt(r())
    return [Math.cos(a) * q * rx * 0.7, Math.sin(a) * q * ry * 0.65, 0.38 + r() * 0.22] as const
  })
  cols.forEach((c, i) =>
    P.forEach(([a, b, s]) =>
      disc(g, c, x + a * (1 - i * 0.08) - i * rx * 0.09, y + b * (1 - i * 0.08) - i * ry * 0.13, rx * s * (1 - i * 0.22), ry * s * (1 - i * 0.22) * 1.1),
    ),
  )
}
export function cloud(g: Ctx, x: number, y: number, w: number, cols: readonly string[], r: Rand): void {
  const n = Math.max(4, (w / 11) | 0),
    P = Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1)
      return [x - w / 2 + w * u, (0.35 + 0.65 * Math.sin(u * Math.PI)) * w * (0.13 + r() * 0.09)] as const
    })
  g.save()
  g.beginPath()
  g.rect(x - w, y - w, w * 2, w)
  g.clip()
  cols.forEach((c, i) => P.forEach(([a, b]) => disc(g, c, a - i * 1.5, y - b * 0.45 - i * b * 0.24, b * (1 - i * 0.2))))
  g.restore()
}
export function tree(g: Ctx, x: number, y: number, s: number, cols: readonly string[], r: Rand): void {
  box(g, '#7a4a30', x - s * 0.07, y - s * 0.6, s * 0.14, s * 0.62)
  box(g, '#5b3524', x + s * 0.02, y - s * 0.6, s * 0.05, s * 0.62)
  line(g, '#7a4a30', s * 0.06, [
    [x, y - s * 0.45],
    [x + s * 0.18, y - s * 0.7],
  ])
  puff(g, x, y - s * 0.95, s * 0.52, s * 0.5, cols, r, 13)
}
export const LEAF = ['#2c7a4b', '#46a85a', '#84d06b'],
  LEAF2 = ['#1f6a56', '#36966a', '#69c486'],
  PINK = ['#c8577f', '#ee8aa8', '#ffc4d2']
export interface WindowStyle {
  frame?: string
  edge?: string
  glass?: string
  glass2?: string
  cur?: string
  sill?: string
  lit?: number
  plant?: number
}
export function win(g: Ctx, x: number, y: number, w: number, h: number, r: Rand, o: WindowStyle = {}): void {
  const f = o.frame || '#fff4dc',
    lit = r() < (o.lit ?? 0.25)
  box(g, o.edge || '#5a4650', x - 2, y - 2, w + 4, h + 4)
  box(g, f, x - 1, y - 1, w + 2, h + 2)
  box(g, lit ? '#ffd873' : o.glass || '#5fb7dc', x, y, w, h)
  box(g, lit ? '#ffeeb0' : o.glass2 || '#9fe0f2', x, y, w, Math.ceil(h * 0.35))
  if (!lit) {
    for (let i = 0; i < 4; i++) box(g, '#d9f7ff', x + w - 4 - i, y + 2 + i * 2, 2, 2)
  }
  const k = r()
  if (k < 0.2) {
    box(g, o.cur || '#e8697a', x, y, 3, h)
    box(g, o.cur || '#e8697a', x + w - 3, y, 3, h)
    box(g, o.cur || '#e8697a', x, y, w, 2)
  } else if (k < 0.32 && w > 7) {
    disc(g, '#4a2f3c', x + w / 2, y + h - 6, 2.4)
    box(g, '#4a2f3c', x + w / 2 - 3, y + h - 4, 6, 4)
  } else if (k < 0.4 && w > 7) {
    box(g, '#33303f', x + 2, y + h - 4, 5, 4)
    box(g, '#33303f', x + 2, y + h - 6, 1, 2)
    box(g, '#33303f', x + 5, y + h - 6, 1, 2)
  } else {
    box(g, f, x + (w >> 1), y, 1, h)
    if (h > 10) box(g, f, x, y + ((h * 0.45) | 0), w, 1)
  }
  box(g, o.sill || '#fff4dc', x - 2, y + h + 1, w + 4, 2)
  if (r() < (o.plant ?? 0.22)) {
    for (let i = 0; i < w; i += 2) box(g, i % 4 ? '#46a85a' : '#2c7a4b', x + i, y + h - 2, 2, 3)
    box(g, '#ff7f8f', x + 2, y + h - 3, 2, 2)
    box(g, '#ffd25e', x + w - 4, y + h - 3, 2, 2)
  }
}

/* City pieces */
export function house(g: Ctx, x: number, y: number, w: number, h: number, wall: string, roof: string, r: Rand): void {
  const rh = w * 0.42,
    wd = mixColor(wall, '#5a3a5a', 0.25),
    rd = mixColor(roof, '#3a1f3a', 0.3)
  box(g, wall, x, y - h, w, h)
  box(g, wd, x + w * 0.78, y - h, w * 0.22, h)
  box(g, mixColor(wall, '#6a4a5a', 0.35), x, y - h, w, 2)
  box(g, '#a65a4a', x + w * 0.7, y - h - rh * 0.95, w * 0.12, rh * 0.7)
  box(g, '#f0e0d0', x + w * 0.68, y - h - rh * 0.98, w * 0.16, 2)
  poly(g, roof, [
    [x - 4, y - h + 1],
    [x + w * 0.32, y - h - rh],
    [x + w * 0.72, y - h - rh],
    [x + w + 4, y - h + 1],
  ])
  poly(g, rd, [
    [x + w * 0.72, y - h - rh],
    [x + w + 4, y - h + 1],
    [x + w * 0.8, y - h + 1],
    [x + w * 0.62, y - h - rh],
  ])
  for (let i = 1; i < 4; i++) box(g, rd, x + w * 0.32 * (1 - i / 4) - 2, y - h - rh + (rh * i) / 4, w * 0.5 + i * w * 0.1, 1)
  win(g, x + 5, y - h + 7, 9, 10, r, { lit: 0.15, edge: wd })
  if (w > 44) win(g, x + w - 17, y - h + 7, 9, 10, r, { lit: 0.15, edge: wd })
  box(g, '#6b3f3f', x + w * 0.42, y - 17, 10, 17)
  box(g, '#a8604f', x + w * 0.42 + 1, y - 16, 8, 16)
  box(g, '#ffd25e', x + w * 0.42 + 6, y - 8, 1, 2)
}
export interface TowerBlockStyle {
  shade?: string
  win?: string
  step?: number
  lit?: number
  on?: string
}
export function tall(g: Ctx, x: number, y: number, w: number, h: number, c: string, r: Rand, o: TowerBlockStyle = {}): void {
  const d = mixColor(c, o.shade || '#2a2f6a', 0.3),
    l = mixColor(c, '#fff6dc', 0.35)
  x = Math.round(x)
  w = Math.round(w)
  h = Math.round(h)
  box(g, c, x, y - h, w, h)
  box(g, l, x, y - h, 2, h)
  box(g, d, x + w * 0.72, y - h, w * 0.28, h)
  box(g, l, x - 1, y - h - 2, w + 2, 3)
  const k = r()
  if (k < 0.35) {
    box(g, d, x + w * 0.3, y - h - 9, w * 0.4, 8)
    box(g, c, x + w * 0.3, y - h - 9, w * 0.26, 8)
    line(g, d, 1.5, [
      [x + w / 2, y - h - 9],
      [x + w / 2, y - h - 24],
    ])
    box(g, '#ff6b6b', x + w / 2 - 1, y - h - 26, 2, 2)
  } else if (k < 0.6)
    poly(g, d, [
      [x, y - h - 1],
      [x + w / 2, y - h - w * 0.7],
      [x + w, y - h - 1],
    ])
  else if (k < 0.8) {
    box(g, '#a8604f', x + 4, y - h - 10, 9, 8)
    poly(g, '#7b4a4a', [
      [x + 3, y - h - 10],
      [x + 8.5, y - h - 14],
      [x + 14, y - h - 10],
    ])
  }
  if (o.win) {
    const st = o.step || 6
    for (let j = y - h + 5; j < y - 3; j += st + 1)
      for (let i = x + 4; i < x + w - 4; i += st)
        box(g, r() < (o.lit ?? 0.2) ? o.on || '#ffe59a' : i > x + w * 0.7 ? mixColor(d, '#1f2456', 0.25) : o.win, i, j, st - 3, st - 3)
  }
}
export function stars(g: Ctx, n: number, r: Rand, cols: readonly string[] = ['#fff', '#c9d8ff', '#ffe9b8']): void {
  for (let i = 0; i < n; i++) {
    const x = (r() * W) | 0,
      y = (r() * H) | 0,
      c = cols[(r() * cols.length) | 0]!
    box(g, c, x, y, 1, 1)
    if (r() < 0.12) {
      g.globalAlpha = 0.6
      box(g, c, x - 1, y, 3, 1)
      box(g, c, x, y - 1, 1, 3)
      g.globalAlpha = 1
    }
  }
}
export function planet(g: Ctx, x: number, y: number, R: number, cols: readonly string[], r: Rand, bands = false): void {
  disc(g, cols[0]!, x, y, R)
  g.save()
  g.beginPath()
  g.arc(x, y, R, 0, TAU)
  g.clip()
  if (bands)
    for (let i = -R; i < R; i += R / 5) disc(g, cols[1 + ((((i / R) * 5 + 9) | 0) % 2)]!, x + Math.sin(i) * 4, y + i, R * 1.3, R * 0.06 + r() * R * 0.07)
  else for (let i = 0; i < 12; i++) disc(g, cols[1]!, x + (r() - 0.5) * R * 1.8, y + (r() - 0.5) * R * 1.8, R * (0.08 + r() * 0.2), R * (0.05 + r() * 0.1))
  g.fillStyle = cols[3] || 'rgba(20,10,50,.45)'
  g.beginPath()
  g.arc(x, y, R * 1.05, 0, TAU)
  g.arc(x - R * 0.4, y - R * 0.35, R * 1.12, 0, TAU, true)
  g.fill('evenodd')
  g.restore()
}
export function crater(g: Ctx, x: number, y: number, rx: number, c: readonly string[]): void {
  disc(g, c[0]!, x, y, rx, rx * 0.36)
  disc(g, c[1]!, x, y + rx * 0.07, rx * 0.86, rx * 0.27)
  disc(g, c[2]!, x + rx * 0.1, y + rx * 0.13, rx * 0.62, rx * 0.16)
}
