import { box, disc, layer, lcg, makeCanvas, poly, type Ctx } from '@/games/shared/pixel'
import { cloud } from './props'
import { FLOOR_HEIGHT, H, snap, W } from './size'

/** Everything the events put on top of the normal picture. Strengths go from 0 to 1. */
export interface Effects {
  wind: number
  quake: number
  blackout: number
  fog: number
  rush: number
  zeroGravity: number
}

export const noEffects = (): Effects => ({ wind: 0, quake: 0, blackout: 0, fog: 0, rush: 0, zeroGravity: 0 })

/** A small moving block, placed on real screen pixels. */
function bar(c: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = color
  c.fillRect(snap(x), snap(y), w, h)
}

export function drawWind(c: Ctx, strength: number, t: number, space: boolean): void {
  const colors = space ? ['#ffb347', '#ff7a5c', '#fff0b0'] : ['#ffffff', '#e8f6ff', '#ffffff']
  for (let i = 0; i < 26; i++) {
    const speed = 230 + ((i * 37) % 140)
    const length = 18 + ((i * 23) % 34)
    const x = ((i * 97 + t * speed) % (W + 120)) - 60
    const y = 78 + ((i * 61) % 300) + Math.sin(t * 3 + i) * 4
    c.globalAlpha = strength * (0.35 + ((i * 7) % 5) * 0.1)
    bar(c, colors[i % 3]!, snap(x), snap(y), length, i % 4 ? 1 : 2)
    // Leaves on Earth, sparks in space.
    if (i % 4 === 0) bar(c, space ? '#fff0b0' : i % 8 ? '#6fbf4a' : '#f2a24b', snap(x + length + 5), snap(y + Math.sin(t * 9 + i) * 5), 3, 3)
  }
  c.globalAlpha = 1
}

/** Falling rubble, or burning meteors in space. */
export function drawQuake(c: Ctx, strength: number, t: number, meteors: boolean): void {
  c.globalAlpha = strength
  for (let i = 0; i < 14; i++) {
    const fall = (t * (meteors ? 260 : 190) + i * 71) % (H + 60)
    const x = (i * 59 + (meteors ? fall * 0.5 : 0)) % W
    if (meteors) {
      bar(c, '#ff7a3c', x - 6, fall - 40, 2, 10)
      bar(c, '#ffb347', x - 3, fall - 33, 3, 8)
      disc(c, '#8a5a48', x, fall - 24, 4)
      disc(c, '#ffdf8a', x - 1, fall - 25, 2)
    } else {
      bar(c, '#5d5148', x, fall - 30, 4, 4)
      bar(c, '#a3927f', x, fall - 30, 3, 2)
    }
  }
  c.globalAlpha = 1
}

let night: HTMLCanvasElement | null = null

/**
 * Darkness with one hole in it: the crane's searchlight. `windows` are the
 * floors on screen, drawn as a few lit windows on top of the dark.
 */
export function drawBlackout(c: Ctx, strength: number, lampX: number, lampY: number, windows: readonly { x: number; y: number; width: number }[]): void {
  night ??= makeCanvas(W, H)
  const g = night.getContext('2d')!
  g.globalCompositeOperation = 'source-over'
  g.clearRect(0, 0, W, H)
  g.fillStyle = '#04060f'
  g.fillRect(0, 0, W, H)
  g.globalCompositeOperation = 'destination-out'
  for (const [spread, alpha] of [
    [1.25, 0.35],
    [1, 0.55],
  ] as const) {
    g.globalAlpha = alpha
    g.beginPath()
    g.moveTo(lampX - 6, lampY)
    g.lineTo(lampX + 6, lampY)
    g.lineTo(lampX + 62 * spread, lampY + 100)
    g.lineTo(lampX - 62 * spread, lampY + 100)
    g.fill()
  }
  g.globalAlpha = 1
  c.globalAlpha = strength * 0.96
  c.drawImage(night, 0, 0)
  c.globalAlpha = strength
  for (const f of windows) {
    const count = Math.max(1, Math.floor(f.width / 18))
    for (let i = 0; i < count; i++) {
      if ((i * 7 + Math.round(f.width)) % 3 === 2) continue
      const x = f.x + (f.width * (i + 0.5)) / count - 3
      bar(c, '#7a5a20', x - 1, f.y + 8, 9, 11)
      bar(c, '#ffd873', x, f.y + 9, 7, 9)
    }
  }
  c.globalAlpha = 1
}

const banks: Record<string, HTMLCanvasElement> = {}
/** Exported so it can be drawn ahead of time. */
export function fogBank(space: boolean): HTMLCanvasElement {
  return (banks[String(space)] ??= layer(W * 2, 170, (g) => {
    const colors: [string, string, string] = space ? ['#5b3a8f', '#8a5ac0', '#b58ae0'] : ['#b9c6d8', '#d5dfea', '#eef3f8']
    const r = lcg(8)
    for (let j = 0; j < 5; j++) for (let i = -1; i < 9; i++) cloud(g, i * 62 + (j % 2) * 30, 48 + j * 28, 120, colors, r)
    // The bank repeats, so it can scroll without a seam.
    g.drawImage(g.canvas, 0, 0, W, 170, W, 0, W, 170)
  }))
}

/** A cloud bank around the top of the tower. It thins out for a moment now and then. */
export function drawFog(c: Ctx, strength: number, t: number, towerTop: number, space: boolean): void {
  const bank = fogBank(space)
  const thin = Math.max(0, Math.sin(t * 1.1)) ** 6
  c.globalAlpha = strength * (0.97 - thin * 0.45)
  c.drawImage(bank, -snap((t * 14) % W), snap(towerTop - 22))
  c.globalAlpha = 1
}

/** Speed lines and confetti. */
export function drawRush(c: Ctx, strength: number, t: number): void {
  const colors = ['#ffd25e', '#6ee7c8', '#ff7a9c', '#9b6bff', '#ffffff']
  c.globalAlpha = strength * 0.5
  for (let i = 0; i < 14; i++) {
    const x = i % 2 ? (i * 11) % 44 : W - ((i * 13) % 44)
    bar(c, '#fff3b0', x, ((i * 67 + t * 620) % (H + 80)) - 70, 2, 46)
  }
  c.globalAlpha = strength
  for (let i = 0; i < 34; i++) {
    const x = (i * 61 + Math.sin(t * 3 + i) * 10 + W) % W
    bar(c, colors[i % 5]!, snap(x), snap((i * 47 + t * (70 + (i % 5) * 18)) % H), 3, i % 2 ? 2 : 4)
  }
  c.globalAlpha = 1
}

/** Small lights drifting up, as if everything weighs nothing. */
export function drawZeroGravity(c: Ctx, strength: number, t: number): void {
  c.globalAlpha = strength * 0.16
  box(c, '#7a5cff', 0, 0, W, H)
  c.globalAlpha = strength * 0.9
  for (let i = 0; i < 24; i++) {
    const y = H - ((i * 53 + t * (16 + (i % 4) * 8)) % (H + 20))
    disc(c, i % 3 ? '#b7a6ff' : '#ffffff', (i * 71 + Math.sin(t + i) * 6 + W) % W, y, 1 + (i % 3) * 0.7)
  }
  c.globalAlpha = 1
}

/** The bubble around a floating floor. */
export function drawBubble(c: Ctx, x: number, y: number, width: number, t: number): void {
  c.strokeStyle = '#c9f3ff'
  c.lineWidth = 2
  c.globalAlpha = 0.85
  c.beginPath()
  c.ellipse(x + width / 2, y + FLOOR_HEIGHT / 2, width / 2 + 12 + Math.sin(t * 6), 27 + Math.cos(t * 6), 0, 0, Math.PI * 2)
  c.stroke()
  c.globalAlpha = 0.14
  c.fillStyle = '#c9f3ff'
  c.fill()
  c.globalAlpha = 1
}

/** The tractor beam of the alien thief, from its saucer to the top floor. */
export function drawBeam(c: Ctx, x: number, y: number, floor: { x: number; y: number; width: number }, t: number): void {
  c.globalAlpha = 0.3 + Math.sin(t * 12) * 0.08
  poly(c, '#8dff9a', [
    [x - 5, y],
    [x + 5, y],
    [floor.x + floor.width, floor.y + FLOOR_HEIGHT],
    [floor.x, floor.y + FLOOR_HEIGHT],
  ])
  c.globalAlpha = 1
}

const golden = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()
/** The same storey, made of gold. */
export function goldStorey(picture: HTMLCanvasElement): HTMLCanvasElement {
  let gold = golden.get(picture)
  if (!gold) {
    gold = makeCanvas(picture.width, picture.height)
    const g = gold.getContext('2d')!
    g.drawImage(picture, 0, 0)
    g.globalCompositeOperation = 'source-atop'
    g.globalAlpha = 0.62
    g.fillStyle = '#ffc52e'
    g.fillRect(0, 0, gold.width, gold.height)
    g.globalAlpha = 0.5
    g.fillStyle = '#fff6c4'
    g.fillRect(0, 0, gold.width, 5)
    golden.set(picture, gold)
  }
  return gold
}
