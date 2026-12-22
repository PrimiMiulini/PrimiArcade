/**
 * Small canvas toolkit for pixel art drawn in code. Pictures are painted with
 * ordinary paths at low resolution, then scaled up with image-rendering: pixelated.
 */
export type Ctx = CanvasRenderingContext2D
export type Point = [x: number, y: number]
export type Rand = () => number
export const TAU = Math.PI * 2
export const makeCanvas = (w: number, h: number): HTMLCanvasElement => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
/** Repeatable random numbers, so a picture looks the same every time it is drawn. */
export const lcg =
  (s: number): Rand =>
  () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
export const hex = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export const mixColor = (a: string, b: string, t: number): string => {
  const to = hex(b)
  return (
    '#' +
    hex(a)
      .map((v, i) =>
        Math.round(v + (to[i]! - v) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
/* Draw with smooth paths, then harden the outer edge so it reads as pixel art. */
export function layer(w: number, h: number, fn: (g: Ctx) => void, soft = false): HTMLCanvasElement {
  const g = makeCanvas(w, h).getContext('2d', { willReadFrequently: true })!
  fn(g)
  const d = g.getImageData(0, 0, w, h)
  if (!soft) {
    const a = d.data
    for (let i = 3; i < a.length; i += 4) a[i] = a[i]! > 110 ? 255 : 0
  }
  // Hand over a plain canvas: the browser keeps those on the graphics card, so
  // drawing them every frame doesn't upload the picture again and again.
  const c = makeCanvas(w, h)
  c.getContext('2d')!.putImageData(d, 0, 0)
  return c
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
/* Dithered sky, a band of rows per step. glow: [x,y,radius,colour,strength] */
export function* skySteps(W: number, H: number, stops: [number, string][], glows: [number, number, number, string, number][] = [], N = 26): Generator<undefined, HTMLCanvasElement> {
  const c = makeCanvas(W, H),
    g = c.getContext('2d')!,
    d = g.createImageData(W, H),
    S = stops.map(([t, h]) => [t, hex(h)] as const),
    GL = glows.map(([x, y, r, h, s]) => [x, y, r, hex(h), s] as const)
  // The gradient only depends on the row and the 4-pixel dither pattern.
  const base = [0, 1, 2, 3].map(() => [0, 0, 0])
  const col = [0, 0, 0]
  for (let y = 0; y < H; y++) {
    if (y && y % 100 === 0) yield
    for (let q = 0; q < 4; q++) {
      const b = BAYER[(y & 3) * 4 + q]!,
        t = Math.min(1, Math.floor((y / H) * N + b) / N)
      let k = 0
      while (k < S.length - 2 && t > S[k + 1]![0]) k++
      const [a, A] = S[k]!,
        [e, E] = S[k + 1]!,
        u = Math.max(0, Math.min(1, (t - a) / (e - a)))
      for (let i = 0; i < 3; i++) base[q]![i] = A[i]! + (E[i]! - A[i]!) * u
    }
    for (let x = 0; x < W; x++) {
      const b = BAYER[(y & 3) * 4 + (x & 3)]!,
        from = base[x & 3]!
      for (let i = 0; i < 3; i++) col[i] = from[i]!
      for (const [gx, gy, r, C, s] of GL) {
        const dx = x - gx,
          dy = y - gy
        if (dx * dx + dy * dy >= r * r) continue
        const f = 1 - Math.sqrt(dx * dx + dy * dy) / r,
          m = Math.min(1, (Math.floor(f * f * 12 + b) / 12) * s)
        for (let i = 0; i < 3; i++) col[i]! += (C[i]! - col[i]!) * m
      }
      const i = (y * W + x) * 4
      d.data[i] = col[0]!
      d.data[i + 1] = col[1]!
      d.data[i + 2] = col[2]!
      d.data[i + 3] = 255
    }
  }
  g.putImageData(d, 0, 0)
  return c
}
/** The same sky, drawn at once. */
export function sky(...args: Parameters<typeof skySteps>): HTMLCanvasElement {
  const steps = skySteps(...args)
  for (;;) {
    const step = steps.next()
    if (step.done) return step.value
  }
}
export const box = (g: Ctx, c: string, x: number, y: number, w: number, h: number): void => {
  g.fillStyle = c
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
export const disc = (g: Ctx, c: string, x: number, y: number, r: number, ry = r): void => {
  g.fillStyle = c
  g.beginPath()
  g.ellipse(x, y, r, ry, 0, 0, TAU)
  g.fill()
}
export const poly = (g: Ctx, c: string, p: readonly Point[]): void => {
  g.fillStyle = c
  g.beginPath()
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fill()
}
export const line = (g: Ctx, c: string, w: number, p: readonly Point[]): void => {
  g.strokeStyle = c
  g.lineWidth = w
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.beginPath()
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.stroke()
}
