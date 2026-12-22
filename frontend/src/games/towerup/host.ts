import { startMusic, stopMusic } from '@/app/services/music'
import { playSfx, unlockAudio } from '@/app/services/sfx'
import { randomSeed, seededRng } from '@/games/woodcutter/core/rng'
import { Ambient } from './ambient'
import type { Actor } from './art/actors'
import { storey } from './art/building'
import { goldStorey, noEffects, type Effects } from './art/events'
import { cameraFor, drawFrame, floorY, type Debris, type DrawnFloor, type Particle } from './art/render'
import { FLOOR_HEIGHT, H, W } from './art/size'
import { warmUp } from './art/warmup'
import { BALANCE, EVENTS, eventName, FLOORS_PER_WORLD, THREATS, WORLDS, worldForFloors, type TowerBlessing } from './config'
import { TowerRun, type Floor, type LandResult, type RunNews, type TowerEvent } from './core/run'
import { recordTowerRun, type TowerRunSummary } from './records'

export type Phase = 'ready' | 'playing' | 'paused' | 'choosing' | 'contract' | 'over'

export interface TowerSnapshot {
  phase: Phase
  floors: number
  combo: number
  shields: number
  autoPerfectLeft: number
  blessings: number
  world: string
  event: (TowerEvent & { name: string; threat: boolean }) | null
  /** Perfects in a row towards a Rush Hour, or null while none can be earned. */
  rushStreak: number | null
  offer: { cards: (TowerBlessing & { stacks: number })[]; rerollsLeft: number } | null
}

export interface TowerOutcome {
  summary: TowerRunSummary
  previousBest: number
  newBest: boolean
  survived: number
  /** Floors the player dropped, for the online score check. */
  drops: number
  blessings: { id: string; name: string; rarity: string; stacks: number }[]
}

export interface TowerCallbacks {
  onUpdate(s: TowerSnapshot): void
  onMessage(text: string): void
  onGameOver(o: TowerOutcome): void
  reducedMotion(): boolean
}

const GRAVITY = 1500
/** How far above the tower the floor hangs, and the hook above the floor. */
const HANG_GAP = 62
const SLING = 42
/** The hook can't go higher than this, or it would stick out above the crane. */
const HOOK_TOP = 68
const WORLD_BLEND_S = 1.3
/** Longest step the game simulates at once, so a slow frame can't skip a landing. */
const MAX_STEP_S = 0.035
/** Fall speed in pixels per second: right after a tap, and while floating. */
const DROP_SPEED = 60
const FLOAT_SPEED = 34
/** How long stolen floors take to reach the saucer. */
const STEAL_S = 0.9
/** Sharpest picture: more screen pixels per game pixel than this costs time and shows nothing. */
const MAX_SCALE = 3
/** Slower than this on average (about 45 frames per second) and the picture gets coarser. */
const SLOW_FRAME_MS = 22
/** Or this much work per frame, which leaves too little room for slower moments. */
const HEAVY_WORK_MS = 4
const FRAMES_TO_JUDGE = 40

type LiveDebris = Debris & { vx: number; vy: number; spin: number }
type StolenFloor = DrawnFloor & { y: number; scale: number; age: number; from: { x: number; y: number }; to: { x: number; y: number } }
type LiveParticle = Particle & { vx: number; vy: number }

/** Connects the Vue page, the rules (core/run.ts) and the canvas drawing. */
export class TowerUpHost {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly cb: TowerCallbacks
  private run!: TowerRun
  private phase: Phase = 'ready'
  private floors: DrawnFloor[] = []
  private cargo: (DrawnFloor & { y: number; attached: boolean; speed: number; floating: boolean; upper?: HTMLCanvasElement }) | null = null
  private hookY = 0
  private camera = 0
  private world = 0
  private previousWorld: number | null = null
  private blend = 1
  private sway = 0
  /** Follows the tower height smoothly, so the bend doesn't jump when a floor lands. */
  private leanHeight = 1
  private effects: Effects = noEffects()
  private thief: Actor | null = null
  private stolen: StolenFloor[] = []
  /** Whole seconds left on the event clock, so the page only updates when it changes. */
  private clock = Infinity
  private debris: LiveDebris[] = []
  private particles: LiveParticle[] = []
  private ambient = new Ambient()
  private time = 0
  private playedMs = 0
  private lastFrame = 0
  private raf = 0
  /** Backdrop position in this world and the previous one, following the tower smoothly. */
  private progress = 0
  private previousProgress = 1
  /** Screen pixels per game pixel, and how far it was lowered for a slow device. */
  private scale = 1
  private coarser = 0
  private slowMs = 0
  private workMs = 0
  private judged = 0
  private frame = 0
  private readonly resized: ResizeObserver | null

  constructor(canvas: HTMLCanvasElement, callbacks: TowerCallbacks) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.cb = callbacks
    this.fit()
    this.resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.fit())
    this.resized?.observe(canvas)
    this.reset()
    this.raf = requestAnimationFrame((now) => {
      this.lastFrame = now
      this.loop(now)
    })
  }

  destroy(): void {
    cancelAnimationFrame(this.raf)
    this.resized?.disconnect()
    stopMusic()
  }

  /** Gives the canvas as many pixels as it covers on screen, or a whole fraction of that. */
  private fit(): void {
    const { canvas } = this
    const full = (canvas.clientWidth * (window.devicePixelRatio || 1)) / W || 1
    const scale = full / (Math.ceil(full / MAX_SCALE) + this.coarser)
    // Close to one to one, extra pixels would only blur the art.
    this.scale = scale < 1.2 ? 1 : scale
    const width = Math.round(W * this.scale)
    const height = Math.round(H * this.scale)
    if (canvas.width === width && canvas.height === height) return
    canvas.width = width
    canvas.height = height
    // Resizing resets the canvas, so this has to be set again.
    this.ctx.imageSmoothingEnabled = false
  }

  /** Keeps the game fluent on slow devices by drawing fewer pixels. */
  private judgeSpeed(ms: number, work: number): void {
    // A long gap is a hidden tab or a one-off, not a slow device.
    if (ms > 200 || this.scale <= 1) return
    this.slowMs += ms
    this.workMs += work
    if (++this.judged < FRAMES_TO_JUDGE) return
    if (this.slowMs / this.judged > SLOW_FRAME_MS || this.workMs / this.judged > HEAVY_WORK_MS) {
      this.coarser++
      this.fit()
    }
    this.slowMs = 0
    this.workMs = 0
    this.judged = 0
  }

  /** The one action of the game. The first tap starts the run and drops the first floor. */
  drop(): void {
    unlockAudio()
    if (this.phase === 'ready') {
      this.phase = 'playing'
      startMusic()
    }
    if (this.phase !== 'playing' || !this.cargo || !this.run.release()) return
    // A second tap in zero gravity stops the floating and lets the floor drop.
    this.cargo.floating = this.run.floating
    this.cargo.attached = false
    this.cargo.speed = this.run.floating ? FLOAT_SPEED : DROP_SPEED
    playSfx(this.run.floating ? 'float' : 'drop')
    this.emit()
  }

  pause(): void {
    if (this.phase !== 'playing') return
    this.phase = 'paused'
    stopMusic()
    this.emit()
  }

  resume(): void {
    if (this.phase !== 'paused') return
    this.phase = 'playing'
    startMusic()
    this.emit()
  }

  restart(): void {
    this.reset()
  }

  chooseBlessing(id: string): void {
    if (!this.run.choose(id)) return
    playSfx('stage')
    this.goOn()
  }

  answerContract(sign: boolean): void {
    if (!this.run.answerContract(sign)) return
    playSfx(sign ? 'stage' : 'click')
    this.goOn()
  }

  /** Follows the run after a choice: play on, or show the next thing to choose. */
  private goOn(): void {
    const { phase } = this.run
    this.phase = phase === 'choosing' || phase === 'contract' ? phase : 'playing'
    if (phase === 'quake') playSfx('quake')
    this.hang()
    this.emit()
  }

  reroll(): void {
    if (!this.run.reroll()) return
    playSfx('click')
    this.emit()
  }

  private reset(): void {
    this.run = new TowerRun(seededRng(randomSeed()))
    this.phase = 'ready'
    this.floors = this.run.floors.map((f, i) => this.drawn(f, i))
    this.camera = cameraFor(1)
    this.world = 0
    this.previousWorld = null
    this.blend = 1
    this.sway = 0
    this.leanHeight = 1
    this.progress = 0
    this.previousProgress = 1
    this.effects = noEffects()
    this.thief = null
    this.stolen = []
    this.clock = Infinity
    this.debris = []
    this.particles = []
    this.ambient = new Ambient()
    this.playedMs = 0
    this.hang()
    this.emit()
  }

  private drawn(floor: Floor, index: number): DrawnFloor {
    return { x: floor.x, width: floor.width, picture: storey(index, floor.width) }
  }

  /** Hooks the next floor to the crane. */
  private hang(): void {
    const { run } = this
    const width = run.active('rush') ? BALANCE.maxWidth : run.nextWidth
    const plain = storey(this.floors.length, width)
    this.cargo = { x: 0, y: 0, width, picture: run.active('golden') ? goldStorey(plain) : plain, attached: true, speed: 0, floating: false }
    if (run.active('twin')) this.cargo.upper = storey(this.floors.length + 1, width)
    this.placeCargo()
  }

  private placeCargo(): void {
    if (!this.cargo?.attached) return
    this.cargo.x = this.run.craneX - this.cargo.width / 2
    this.hookY = this.hookFor(this.floors.length)
    this.cargo.y = this.hookY + SLING
  }

  /** Hook height for hanging a floor above storey `index`. A double floor needs one storey more. */
  private hookFor(index: number): number {
    return Math.max(HOOK_TOP + (this.cargo?.upper ? FLOOR_HEIGHT : 0), floorY(index, this.camera) - HANG_GAP - SLING)
  }

  /** While a floor falls, the empty hook winds up to where the next one will hang. */
  private raiseHook(dt: number): void {
    const target = this.hookFor(this.floors.length + (this.cargo?.upper ? 2 : 1))
    this.hookY += (target - this.hookY) * Math.min(1, dt * 14)
  }

  private loop(now: number): void {
    const elapsed = now - this.lastFrame
    const dt = Math.min(MAX_STEP_S, Math.max(0, elapsed / 1000))
    this.lastFrame = now
    this.frame++
    // Draw what comes later while nothing is falling: everything on the ready screen, only the next world during play.
    if (this.phase === 'ready') {
      if (this.frame % 2 === 0) warmUp()
    } else if (this.frame % 12 === 0 && this.cargo?.attached !== false) warmUp(this.world + 1)
    const start = performance.now()
    if (this.phase !== 'paused') this.step(dt)
    this.render()
    this.judgeSpeed(elapsed, performance.now() - start)
    this.raf = requestAnimationFrame((t) => this.loop(t))
  }

  private step(dt: number): void {
    this.time += dt
    if (this.phase === 'playing') this.playedMs += dt * 1000
    // The crane also moves on the ready screen, so the first tap can be timed.
    if (this.phase === 'ready' || this.phase === 'playing') {
      const news = this.run.update(dt)
      if (news) this.report(news)
      const clock = Math.ceil(this.run.event?.timeLeft ?? Infinity)
      if (clock !== this.clock) {
        this.clock = clock
        this.emit()
      }
    }
    this.updateEffects(dt)
    this.leanHeight += (this.floors.length - 1 - this.leanHeight) * Math.min(1, dt * 6)
    // Two floors at once is a long way up, so the camera already leaves while they fall.
    const coming = this.cargo?.upper && !this.cargo.attached ? 2 : 0
    this.camera += (cameraFor(this.floors.length + coming) - this.camera) * Math.min(1, dt * 6)
    const climbed = (this.run.peak % FLOORS_PER_WORLD) / FLOORS_PER_WORLD
    this.progress += (climbed - this.progress) * Math.min(1, dt * 4)
    this.previousProgress += (1 - this.previousProgress) * Math.min(1, dt * 4)
    this.placeCargo()
    if (this.cargo && !this.cargo.attached) {
      this.raiseHook(dt)
      if (this.cargo.floating) this.cargo.x = this.run.craneX - this.cargo.width / 2
      else this.cargo.speed += GRAVITY * dt
      this.cargo.y += this.cargo.speed * dt
      if (this.cargo.y >= floorY(this.floors.length, this.camera)) this.land()
    }

    for (const d of this.debris) {
      d.vy += 700 * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      d.angle += d.spin * dt
    }
    this.debris = this.debris.filter((d) => d.y < H + 60)
    for (const p of this.particles) {
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.life -= dt
    }
    this.particles = this.particles.filter((p) => p.life > 0)
    this.sway *= Math.exp(-dt * 3)
    if (this.blend < 1) this.blend = Math.min(1, this.blend + dt / WORLD_BLEND_S)
    this.ambient.update(dt, this.world)
  }

  private updateEffects(dt: number): void {
    const { run, effects } = this
    const towards = (value: number, on: boolean, seconds: number) => (on ? Math.min(1, value + dt / seconds) : Math.max(0, value - dt / seconds))
    const on = (kind: TowerEvent['kind']) => run.active(kind) && this.phase !== 'over'
    effects.wind = towards(effects.wind, on('wind'), EVENTS.windEase)
    effects.quake = towards(effects.quake, run.phase === 'quake', 0.25)
    effects.blackout = towards(effects.blackout, on('blackout'), 0.5)
    effects.fog = towards(effects.fog, on('fog'), 1)
    effects.rush = towards(effects.rush, on('rush'), 0.3)
    effects.zeroGravity = towards(effects.zeroGravity, on('zerog'), 0.6)

    if (on('heist')) {
      this.thief ??= { kind: 'alien', x: W + 40, y: 190, dir: -1, t: 0, species: 0 }
      this.thief.t += dt
      this.thief.x += (W - 34 - this.thief.x) * Math.min(1, dt * 4)
      this.thief.y = 186 + Math.sin(this.thief.t * 4) * 4
    } else if (this.thief) {
      this.ambient.chaseAway(this.thief)
      this.thief = null
    }
    for (const s of this.stolen) {
      s.age += dt
      const part = Math.min(1, Math.max(0, s.age / STEAL_S))
      s.x = s.from.x + (s.to.x - s.width / 2 - s.from.x) * part
      s.y = s.from.y + (s.to.y - s.from.y) * part ** 2
      s.scale = 1 - part * 0.85
    }
    this.stolen = this.stolen.filter((s) => s.age < STEAL_S)
  }

  /** An event ended by itself: show what it did to the tower. */
  private report(news: RunNews): void {
    if (news.kind === 'rush-over') {
      playSfx('record')
      this.cb.onMessage('Rush Hour over')
    } else if (news.lost.length === 0) {
      if (news.kind === 'quake-over') {
        playSfx('record')
        this.cb.onMessage('Tower held!')
      }
    } else {
      playSfx('hit')
      const count = `${news.lost.length} ${news.lost.length === 1 ? 'floor' : 'floors'}`
      this.cb.onMessage(news.kind === 'stolen' ? `${count} stolen!` : `${count} lost!`)
      const first = this.floors.length - news.lost.length
      this.floors.splice(first).forEach((floor, i) => {
        const y = floorY(first + i, this.camera)
        if (news.kind === 'stolen') {
          const to = { x: this.thief?.x ?? W, y: (this.thief?.y ?? 186) + 14 }
          this.stolen.push({ ...floor, y, scale: 1, age: -i * 0.12, from: { x: floor.x, y }, to })
          return
        }
        const away = i % 2 ? 1 : -1
        this.debris.push({ ...floor, y, angle: 0, vx: away * (35 + i * 20), vy: -60, spin: away * 2 })
        this.burst(floor.x + floor.width / 2, y + FLOOR_HEIGHT, 8, '#e6dccd', false)
      })
    }
    // The next floor may have a new width and number, and a choice may be waiting.
    this.goOn()
  }

  private land(): void {
    const index = this.floors.length
    const cargo = this.cargo!
    const before = this.run.event && { ...this.run.event }
    const result = this.run.land()
    if (!result) return
    this.cargo = null
    const y = floorY(index, this.camera)

    if (result.kind === 'miss' || result.kind === 'saved') {
      const top = this.floors.at(-1)!
      const away = result.lost.x + result.lost.width / 2 > top.x + top.width / 2 + this.run.topOffset ? 1 : -1
      this.debris.push({ ...cargo, angle: 0, vx: away * 40, vy: cargo.speed * 0.5, spin: away * 3 })
      if (result.kind === 'miss') {
        this.finish()
        return
      }
      playSfx('shield')
      this.cb.onMessage(before?.kind === 'golden' ? 'Gold lost, tower safe' : before?.kind === 'zerog' ? 'Floated away' : 'Safety Net!')
    } else this.built(result, index, y, before)

    this.ambient.startle()
    this.announce(before)
    this.goOn()
  }

  /** Sounds and messages for an event that just appeared, started or was beaten. */
  private announce(before: TowerEvent | null): void {
    const { event } = this.run
    if (before?.kind === 'heist' && !event) this.cb.onMessage('Alien scared off!')
    if (!event) return
    if (event.kind === 'rush' && before?.kind !== 'rush') {
      playSfx('record')
      this.cb.onMessage('Rush Hour!')
    } else if (event.kind !== before?.kind) playSfx(isThreat(event) ? 'alarm' : 'shield')
    else if (before.warning && !event.warning) playSfx(event.kind === 'wind' ? 'wind' : 'stage')
  }

  private built(result: Extract<LandResult, { floor: Floor }>, index: number, y: number, event: TowerEvent | null): void {
    const { floor } = result
    const sway = this.run.topOffset
    const gold = event?.kind === 'golden'
    const storeyHere = this.drawn(floor, index)
    if (gold) storeyHere.picture = goldStorey(storeyHere.picture)
    this.floors.push(storeyHere)
    if (result.extra) this.floors.push(this.drawn(result.extra, index + 1))
    if (result.kind === 'perfect') {
      this.sway = 0
      playSfx('perfect', Math.min(12, this.run.combo - 1))
      this.cb.onMessage(gold ? 'Full width!' : this.run.combo > 1 ? `Perfect x${this.run.combo}` : 'Perfect!')
      for (const x of [floor.x, floor.x + floor.width]) this.burst(x + sway, y + FLOOR_HEIGHT, 6, '#ffe27a', true)
    } else {
      playSfx('land')
      this.burst(floor.x + floor.width / 2 + sway, y + FLOOR_HEIGHT, 8, '#ffffff', false)
      if (result.cut) {
        const away = result.cut.x > floor.x + sway ? 1 : -1
        this.debris.push({ ...this.drawn(result.cut, index), y, angle: 0, vx: away * 30, vy: 0, spin: away * 3 })
        this.sway = this.cb.reducedMotion() ? 0 : Math.min(1.5, result.cut.width * 0.05)
      }
    }
    const world = worldForFloors(this.run.peak)
    if (world !== this.world) {
      this.previousWorld = this.world
      this.previousProgress = this.progress
      this.progress = 0
      this.world = world
      this.blend = this.cb.reducedMotion() ? 1 : 0
      playSfx('stage')
      this.cb.onMessage(WORLDS[world]!)
    }
  }

  private burst(x: number, y: number, count: number, color: string, star: boolean): void {
    if (this.cb.reducedMotion()) return
    for (let i = 0; i < count; i++) {
      this.particles.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: -Math.random() * (star ? 90 : 35), size: 2 + Math.random() * 3, life: 0.6, color, star })
    }
  }

  /** Saves the run. Called exactly once per run, when the last floor misses. */
  private finish(): void {
    this.phase = 'over'
    stopMusic()
    const summary: TowerRunSummary = {
      floors: this.run.peak,
      perfects: this.run.perfects,
      maxCombo: this.run.maxCombo,
      durationMs: Math.round(this.playedMs),
      playedAt: new Date().toISOString(),
    }
    const { previousBest, newBest } = recordTowerRun(summary)
    playSfx(newBest ? 'record' : 'hit')
    this.emit()
    this.cb.onGameOver({ summary, previousBest, newBest, survived: this.run.survived, drops: this.run.drops, blessings: this.run.taken() })
  }

  private emit(): void {
    const { run } = this
    this.cb.onUpdate({
      phase: this.phase,
      floors: run.floors.length,
      combo: run.combo,
      shields: run.shields,
      autoPerfectLeft: run.autoPerfectLeft,
      blessings: run.taken().reduce((n, b) => n + b.stacks, 0),
      world: WORLDS[this.world]!,
      event: run.event && { ...run.event, name: eventName(run.event.kind, this.world), threat: isThreat(run.event) },
      rushStreak: run.rushAvailable ? run.rushStreak : null,
      offer: run.offer ? { cards: run.offer.map((b) => ({ ...b, stacks: run.stacks[b.id] ?? 0 })), rerollsLeft: run.rerollsLeft } : null,
    })
  }

  private render(): void {
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    const frame = {
      t: this.time,
      floors: this.floors,
      camera: this.camera,
      world: this.world,
      previousWorld: this.previousWorld,
      blend: this.blend,
      progress: this.progress,
      previousProgress: this.previousProgress,
      actors: this.ambient.actors,
      debris: this.debris,
      particles: this.particles,
      craneX: this.run.craneX,
      hookY: this.hookY,
      cargo: this.cargo,
      sway: this.sway,
      lean: this.run.topOffset,
      leanHeight: this.leanHeight,
      effects: this.effects,
      thief: this.thief,
      stolen: this.stolen,
      shake: !this.cb.reducedMotion(),
    }
    drawFrame(this.ctx, frame, this.scale)
  }
}

const isThreat = (event: TowerEvent) => (THREATS as readonly string[]).includes(event.kind)
