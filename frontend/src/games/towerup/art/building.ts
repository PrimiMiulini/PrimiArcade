import { box, disc, layer, lcg, mixColor, poly } from '@/games/shared/pixel'
import { worldForFloors } from '../config'
import { win } from './props'
import { FLOOR_HEIGHT as FH } from './size'
/* Tower floors */
interface FloorStyle {
  b: string
  l: string
  d: string
  slab: string
  sd: string
  cur?: string
  sill?: string
  brick?: string
  glass?: boolean
  port?: boolean
  neon?: string
}
/** Building style per world. b/l/d: wall, light and dark side. slab: floor edge. sd: outlines. */
const ST: readonly FloorStyle[] = [
  { b: '#f7c98b', l: '#ffe4b5', d: '#d99a63', slab: '#fff1d6', sd: '#b97a55', cur: '#e8697a', sill: '#fff4dc' },
  { b: '#e0775a', l: '#f59c78', d: '#b6523f', slab: '#ffe6c7', sd: '#8e3d38', cur: '#5a8fd6', sill: '#ffe6c7', brick: '#c9614a' },
  { b: '#4f9fd0', l: '#8fd6f0', d: '#2f6fa6', slab: '#e8f6ff', sd: '#27527f', glass: true },
  { b: '#f3f1f7', l: '#ffffff', d: '#c4c5da', slab: '#ff9f7a', sd: '#9a9cbc', cur: '#7a6fd0', sill: '#c4c5da' },
  { b: '#8f9db8', l: '#c0cde0', d: '#66718f', slab: '#ffc94d', sd: '#4b5472', port: true },
  { b: '#dfe4ee', l: '#ffffff', d: '#a7b0c6', slab: '#56d6e8', sd: '#7680a0', port: true },
  { b: '#4b3f7d', l: '#7565b5', d: '#322a5a', slab: '#5ef0c8', sd: '#241d45', neon: '#5ef0c8' },
  { b: '#7a5648', l: '#a87c62', d: '#54382f', slab: '#ffb45e', sd: '#3a2620', neon: '#ffb45e' },
  { b: '#27638a', l: '#4796bd', d: '#1a4566', slab: '#ff9be0', sd: '#123149', neon: '#ff9be0' },
  { b: '#5a4a52', l: '#8a7078', d: '#3c3038', slab: '#ff7a45', sd: '#281f26', neon: '#ffcf5a' },
  { b: '#33364f', l: '#5a5f86', d: '#212338', slab: '#ff8a5a', sd: '#151627', neon: '#ff8a5a' },
  { b: '#3a2a78', l: '#6a4fc4', d: '#271b55', slab: '#ff5fb8', sd: '#1a113d', neon: '#4df0ff' },
]
/* One storey, n = 0 is the lobby. Canvas has 6px margin on each side. */
export function storey(n: number, w: number): HTMLCanvasElement {
  w = Math.max(3, Math.round(w))
  const s = ST[worldForFloors(n)]!,
    r = lcg(n * 977 + 13)
  return layer(w + 12, FH + 4, (g) => {
    const x = 6,
      h = FH
    box(g, '#3a2c42', x - 1, 0, w + 2, h + 1)
    box(g, s.b, x, 0, w, h)
    if (s.brick)
      for (let y = 5; y < h - 3; y += 4) for (let i = (y >> 2) % 2 ? 0 : 4; i < w - 2; i += 8) box(g, (i * 7 + y * 3) % 5 ? s.brick : s.l, x + i, y, 6, 2)
    box(g, s.l, x, 3, Math.min(3, w), h - 3)
    box(g, s.d, x + w - Math.min(7, w * 0.2), 3, Math.min(7, w * 0.2), h - 3)
    if (s.glass) {
      for (let i = 3; i < w - 4; i += 13) {
        const q = Math.min(11, w - 4 - i)
        if (q < 4) break
        const lit = r() < 0.22
        box(g, lit ? '#ffdc80' : '#6cc3e8', x + i, 6, q, h - 9)
        box(g, lit ? '#fff0b8' : '#b7ecfa', x + i, 6, q, 7)
        if (!lit) for (let k = 0; k < 6; k++) if (q - 3 - k > 0) box(g, '#e2fbff', x + i + q - 3 - k, 9 + k * 2, 2, 2)
        box(g, s.d, x + i, 6 + 12, q, 1)
        if (r() < 0.2 && q > 8) {
          disc(g, '#28456b', x + i + 5, 20, 2)
          box(g, '#28456b', x + i + 3, 22, 5, 5)
        }
      }
    } else if (n > 0) {
      const step = s.port ? 17 : 19,
        ww = s.neon ? 12 : 11,
        c = Math.max(1, Math.floor((w - 7) / step)),
        gap = (w - 4) / c
      for (let i = 0; i < c; i++) {
        const q = Math.min(ww, w - 6)
        if (q < 3) break
        const X = Math.round(x + 2 + gap * i + (gap - q) / 2)
        if (s.port) {
          disc(g, s.sd, X + q / 2, 16, q * 0.62 + 1.5)
          disc(g, s.l, X + q / 2, 16, q * 0.62)
          disc(g, r() < 0.3 ? '#ffd873' : '#3f86b8', X + q / 2, 16, q * 0.45)
          disc(g, r() < 0.3 ? '#fff0b8' : '#8fdcf5', X + q / 2 - 1, 14.5, q * 0.22)
        } else if (s.neon) {
          const on = r() < 0.6
          poly(g, s.sd, [
            [X - 1, 16],
            [X + 2, 6],
            [X + q - 2, 6],
            [X + q + 1, 16],
            [X + q - 2, 26],
            [X + 2, 26],
          ])
          poly(g, on ? s.neon : s.l, [
            [X + 1, 16],
            [X + 3, 8],
            [X + q - 3, 8],
            [X + q - 1, 16],
            [X + q - 3, 24],
            [X + 3, 24],
          ])
          poly(g, on ? mixColor(s.neon, '#ffffff', 0.6) : mixColor(s.l, '#ffffff', 0.25), [
            [X + 2, 14],
            [X + 4, 9],
            [X + q - 4, 9],
            [X + q - 5, 14],
          ])
        } else win(g, X, 8, q, 14, r, { ...(s.cur ? { cur: s.cur } : {}), ...(s.sill ? { sill: s.sill } : {}), edge: s.sd, plant: n < 20 ? 0.35 : 0.1 })
      }
      if (s.port && w > 12) {
        for (let i = 4; i < w - 3; i += 8) box(g, s.sd, x + i, h - 3, 1, 1)
      }
      if (s.neon) {
        box(g, s.neon, x, h - 3, w, 1)
      }
      if (n % 5 === 3 && w > 60 && !s.port && !s.neon) {
        const X = x + w / 2 - 24
        box(g, '#3a2c42', X - 1, 19, 50, 8)
        box(g, '#fff4dc', X, 19, 48, 2)
        for (let i = 0; i < 48; i += 4) box(g, '#fff4dc', X + i, 21, 1, 5)
        box(g, s.d, X, 26, 48, 2)
      }
    } else {
      const m = x + w / 2
      for (const X of [x + 7, x + w - 31])
        if (w > 70) {
          box(g, '#7b4a4a', X - 1, 8, 26, 17)
          box(g, '#8fd9ec', X, 9, 24, 15)
          box(g, '#d4f5fb', X, 9, 24, 5)
          box(g, '#fff4dc', X + 11, 9, 2, 15)
          for (let i = 0; i < 26; i += 5) box(g, (i / 5) % 2 ? '#fff4dc' : '#e8697a', X - 1 + i, 6, 5, 4)
        }
      box(g, '#7b4a4a', m - 11, 5, 22, 25)
      box(g, '#3f8f86', m - 9, 7, 18, 23)
      box(g, '#62bdb0', m - 9, 7, 8, 23)
      box(g, '#c8f3f0', m - 7, 10, 5, 8)
      box(g, '#c8f3f0', m + 2, 10, 5, 8)
      box(g, '#ffd25e', m - 2, 20, 1, 3)
      box(g, '#ffd25e', m + 1, 20, 1, 3)
      box(g, '#ffd25e', m - 13, 3, 26, 3)
    }
    box(g, s.slab, x - 3, 0, w + 6, 3)
    box(g, mixColor(s.slab, '#4a2f4a', 0.35), x - 3, 3, w + 6, 1)
    box(g, mixColor(s.b, '#2a1f3a', 0.35), x, 4, w, 1)
    box(g, '#3a2c42', x - 4, 0, 1, 4)
    box(g, '#3a2c42', x + w + 3, 0, 1, 4)
  })
}
