import { box, disc, layer, lcg, type Ctx } from '@/games/shared/pixel'
import { FLOORS_PER_WORLD } from '../config'
import { drawActor, type Actor } from './actors'
import { drawCrane, drawJib } from './crane'
import { drawBeam, drawBlackout, drawBubble, drawFog, drawQuake, drawRush, drawWind, drawZeroGravity, type Effects } from './events'
import { cloud } from './props'
import { scene } from './scenery'
import { FLOOR_HEIGHT, GROUND_Y, H, W } from './size'

export interface DrawnFloor {
  x: number
  width: number
  picture: HTMLCanvasElement
}

/** A floor or cut-off piece tumbling down. */
export interface Debris extends DrawnFloor {
  y: number
  angle: number
}

export interface Particle {
  x: number
  y: number
  size: number
  color: string
  star: boolean
  /** Seconds left. */
  life: number
}

export interface Frame {
  t: number
  floors: readonly DrawnFloor[]
  camera: number
  world: number
  /** The world being left, while `blend` goes from 0 to 1. */
  previousWorld: number | null
  blend: number
  actors: readonly Actor[]
  debris: readonly Debris[]
  particles: readonly Particle[]
  craneX: number
  hookY: number
  /** The floor on the crane or falling from it. */
  cargo: (DrawnFloor & { y: number; attached: boolean; floating?: boolean; upper?: HTMLCanvasElement }) | null
  /** Tower wobble in pixels at the top, after a sloppy landing. */
  sway: number
  /** Height of the tallest tower this run, for the backdrop. */
  peak: number
  /** How far the wind pushes the top floor, and the height it bends to. */
  lean: number
  leanHeight: number
  effects: Effects
  /** The alien stealing floors, while it is there. */
  thief: Actor | null
  /** Stolen floors on their way up, shrinking as they go. */
  stolen: readonly (DrawnFloor & { y: number; scale: number })[]
  /** Shake the whole picture during an earthquake (off with reduced motion). */
  shake: boolean
}

const MOON_FLOOR = 50
let cloudWipe: HTMLCanvasElement | null = null

/** Screen y of the top edge of storey `index` (0 is the lobby). */
export const floorY = (index: number, camera: number) => GROUND_Y - (index + 1) * FLOOR_HEIGHT + camera

/** Camera position that keeps the top of the tower in the same place on screen. */
export const cameraFor = (floors: number) => Math.max(0, floors * FLOOR_HEIGHT - (GROUND_Y - 232))

export function drawBackdrop(c: Ctx, world: number, progress: number, t: number): void {
  const s = scene(world)
  c.drawImage(s.sky, 0, 0)
  for (const [picture, drift] of s.layers) c.drawImage(picture, 0, Math.round(drift * progress))
  if (world === 11) {
    // Arcade world: the neon floor grid scrolls towards the player.
    c.globalAlpha = 0.5
    const phase = (t * 0.6) % 1
    for (let i = 0; i < 9; i++) {
      const y = 280 + (i + phase) ** 2 * 1.75
      if (y < H) box(c, '#ffb0ee', 0, y, W, 1)
    }
    c.globalAlpha = 1
  }
  if (world >= 4) {
    for (let i = 0; i < 10; i++) {
      if (Math.sin(t * 2 + i * 2.4) <= 0.6) continue
      const x = (i * 53 + world * 17) % W
      const y = ((i * 71 + world * 29) % 230) + 20
      box(c, '#fff', x - 1, y, 3, 1)
      box(c, '#fff', x, y - 1, 1, 3)
    }
  }
}

function drawTransition(c: Ctx, world: number, blend: number): void {
  if (world <= 4) {
    // Climbing through a bank of clouds.
    cloudWipe ??= layer(W, 220, (g) => {
      const r = lcg(3)
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) cloud(g, i * 62 + (j % 2) * 28, 70 + j * 34, 120, ['#c4d8f0', '#e8f2fc', '#ffffff'], r)
    })
    c.globalAlpha = 0.94
    c.drawImage(cloudWipe, 0, Math.round(-230 + blend * 660))
  } else {
    // Stars streak past.
    c.globalAlpha = Math.sin(blend * Math.PI) * 0.8
    for (let i = 0; i < 40; i++) box(c, i % 3 ? '#fff' : '#8ff0ff', (i * 47) % W, ((i * 83 + blend * 900) % 460) - 50, 1, 34)
  }
  c.globalAlpha = 1
}

/** Floors below this many from the top stand still while the tower bends. */
const BENDING_FLOORS = 9

/** Sideways shift of storey `index`: the tower bends like a reed, most at the top. */
function bend(f: Frame, index: number): number {
  const top = Math.max(1, f.leanHeight)
  const base = Math.max(0, top - BENDING_FLOORS)
  const part = Math.min(1, Math.max(0, (index - base) / (top - base)))
  const rattle = f.effects.quake * Math.sin(f.t * 34 + index * 0.9) * 4 * part
  return f.lean * part ** 1.3 + rattle
}

function drawTower(c: Ctx, f: Frame): void {
  f.floors.forEach((floor, i) => {
    const y = floorY(i, f.camera)
    if (y > H || y < -40) return
    if (i === 0) {
      c.globalAlpha = 0.28
      disc(c, '#1f3a2a', floor.x + floor.width / 2 + 6, GROUND_Y + f.camera + 1, floor.width * 0.62, 5)
      c.globalAlpha = 1
    }
    const wobble = f.sway * Math.max(0, 1 - (f.floors.length - i) / 9) * Math.sin(f.t * 11)
    c.drawImage(floor.picture, Math.round(floor.x - 6 + wobble + bend(f, i)), Math.round(y))
  })
}

function drawCargo(c: Ctx, f: Frame): void {
  drawJib(c)
  const { cargo } = f
  if (!cargo) {
    drawCrane(c, f.craneX, f.hookY, null)
    return
  }
  const y = Math.round(cargo.y)
  c.drawImage(cargo.picture, Math.round(cargo.x - 6), y)
  if (cargo.floating) drawBubble(c, cargo.x, cargo.y, cargo.width, f.t)
  if (!cargo.upper) {
    drawCrane(c, f.craneX, f.hookY, cargo.attached ? cargo : null)
    return
  }
  // Twin crane: two hooks, each holding one side of a double floor.
  c.drawImage(cargo.upper, Math.round(cargo.x - 6), y - FLOOR_HEIGHT)
  const half = cargo.width / 2
  for (const x of [cargo.x, cargo.x + half]) {
    drawCrane(c, x + half / 2, f.hookY - FLOOR_HEIGHT, cargo.attached ? { x, y: cargo.y - FLOOR_HEIGHT, width: half } : null)
  }
}

export function drawFrame(c: Ctx, f: Frame): void {
  const shake = f.shake ? f.effects.quake * 3 : 0
  if (shake <= 0) {
    drawWorld(c, f)
    return
  }
  // Slightly enlarged, so the shake never shows an empty edge.
  c.save()
  c.translate(W / 2 + Math.sin(f.t * 47) * shake, H / 2 + Math.cos(f.t * 53) * shake)
  c.scale(1.03, 1.03)
  c.translate(-W / 2, -H / 2)
  drawWorld(c, f)
  c.restore()
}

function drawWorld(c: Ctx, f: Frame): void {
  const progress = (f.peak % FLOORS_PER_WORLD) / FLOORS_PER_WORLD
  const blending = f.blend < 1 && f.previousWorld !== null
  if (blending) {
    // The new world is drawn on its own canvas first, so it can fade in as one picture.
    drawBackdrop(c, f.previousWorld!, 1, f.t)
    const next = blendCanvas()
    drawBackdrop(next.getContext('2d')!, f.world, progress, f.t)
    c.globalAlpha = f.blend
    c.drawImage(next, 0, 0)
    c.globalAlpha = 1
  } else {
    drawBackdrop(c, f.world, progress, f.t)
  }

  const groundY = Math.round(GROUND_Y + f.camera)
  const moonY = Math.round(GROUND_Y - MOON_FLOOR * FLOOR_HEIGHT + f.camera)
  const groundVisible = groundY < H + 90
  const moonVisible = moonY > -20 && moonY < H + 170
  if (groundVisible) c.drawImage(scene(0).ground!, 0, groundY - 6)
  if (moonVisible) c.drawImage(scene(5).ground!, 0, moonY - 14)
  for (const a of f.actors) drawActor(c, a)
  drawTower(c, f)
  if (groundVisible) c.drawImage(scene(0).front!, 0, groundY - 78)
  if (moonVisible) c.drawImage(scene(5).front!, 0, moonY - 68)

  const top = f.floors.length - 1
  const topFloor = { x: f.floors[top]!.x + bend(f, top), y: floorY(top, f.camera), width: f.floors[top]!.width }
  if (f.thief) {
    drawBeam(c, f.thief.x, f.thief.y + 14, topFloor, f.t)
    drawActor(c, f.thief)
  }
  for (const s of f.stolen) {
    const w = s.picture.width * s.scale
    const h = s.picture.height * s.scale
    c.drawImage(s.picture, s.x + s.width / 2 - w / 2, s.y, w, h)
  }
  const { effects } = f
  const space = f.world >= 4
  if (effects.fog > 0) drawFog(c, effects.fog, f.t, topFloor.y, space)
  if (effects.zeroGravity > 0) drawZeroGravity(c, effects.zeroGravity, f.t)
  if (effects.wind > 0) drawWind(c, effects.wind, f.t, space)
  if (effects.quake > 0) drawQuake(c, effects.quake, f.t, space && f.world !== 5)
  if (effects.rush > 0) drawRush(c, effects.rush, f.t)
  for (const d of f.debris) {
    c.save()
    c.translate(d.x + d.width / 2, d.y + FLOOR_HEIGHT / 2)
    c.rotate(d.angle)
    c.drawImage(d.picture, -d.picture.width / 2, -FLOOR_HEIGHT / 2)
    c.restore()
  }
  drawCargo(c, f)
  if (effects.blackout > 0) {
    const windows = f.floors
      .map((floor, i) => ({ x: floor.x + bend(f, i), y: floorY(i, f.camera), width: floor.width }))
      .filter((w) => w.y < H && w.y > -FLOOR_HEIGHT)
    drawBlackout(c, effects.blackout, f.craneX, f.hookY - 10, windows)
  }
  for (const p of f.particles) {
    c.globalAlpha = Math.max(0, Math.min(1, p.life * 2))
    if (p.star) {
      box(c, p.color, p.x - 2, p.y, 5, 1)
      box(c, p.color, p.x, p.y - 2, 1, 5)
    } else disc(c, p.color, p.x, p.y, p.size)
  }
  c.globalAlpha = 1
  if (blending) drawTransition(c, f.world, f.blend)
}

let blendTarget: HTMLCanvasElement | null = null
function blendCanvas(): HTMLCanvasElement {
  if (!blendTarget) {
    blendTarget = document.createElement('canvas')
    blendTarget.width = W
    blendTarget.height = H
  }
  return blendTarget
}
