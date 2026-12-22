import { rollOffer } from '@/games/woodcutter/core/blessings'
import type { Rng } from '@/games/woodcutter/core/rng'
import { BALANCE, EVENT_FROM_FLOOR, EVENTS, THREATS, TOWER_BLESSINGS, TREATS, type EventKind, type TowerBlessing } from '../config'

/** One storey of the tower: left edge and width, in game pixels. */
export interface Floor {
  x: number
  width: number
}

/** 'choosing' and 'contract' wait for the player. During 'quake' nothing can be dropped. */
export type RunPhase = 'playing' | 'choosing' | 'contract' | 'quake' | 'over'

export interface TowerEvent {
  kind: EventKind
  /** Announced, but not here yet. */
  warning: boolean
  /** Drops until it starts (warning) or until it ends. Infinity for events that end another way. */
  dropsLeft: number
  /** Rush Hour and Alien heist run on a clock instead. */
  timeLeft: number
  /** Earthquake and contract: Perfects landed so far, and how many are needed. */
  perfects: number
  perfectsNeeded: number
}

/** What update() reports back when an event ends by itself. */
export type RunNews =
  /** Empty `lost` means the tower held. */
  { kind: 'quake-over'; lost: Floor[] } | { kind: 'stolen'; lost: Floor[] } | { kind: 'rush-over' }

/**
 * Floors are stored where they stand in calm weather. Pieces that fall off
 * (`cut`, `lost`) are where they are on screen, sway included.
 */
/** `extra` is the second floor of a twin crane. */
export type LandResult =
  | { kind: 'perfect'; floor: Floor; widened: boolean; extra?: Floor }
  /** `cut` is the piece that hung over the edge (null if nothing was cut). */
  | { kind: 'placed'; floor: Floor; cut: Floor | null; extra?: Floor }
  /** Missed, but it was a golden or floating floor, or a Safety Net caught it: the run goes on. */
  | { kind: 'saved'; lost: Floor }
  | { kind: 'miss'; lost: Floor }

/**
 * The rules of one Tower Up run. No drawing and no timers of its own: the
 * host calls update() every frame, release() on a tap and land() when the
 * falling floor touches the tower.
 */
export class TowerRun {
  phase: RunPhase = 'playing'
  /** Bottom first. The first floor is the lobby, which is already built. */
  readonly floors: Floor[]
  combo = 0
  maxCombo = 0
  perfects = 0
  shields = 0
  autoPerfectLeft = 0
  offer: TowerBlessing[] | null = null
  rerollsLeft: number = BALANCE.freeRerolls
  readonly stacks: Record<string, number> = {}
  /** The tallest the tower has been. This is the score, so a collapse never takes it away. */
  peak = 1
  event: TowerEvent | null = null
  /** Threats that are over, with the tower still standing. */
  survived = 0
  /** Floors dropped by the player. */
  drops = 0
  /** Perfects in a row that count towards the next Rush Hour. */
  rushStreak = 0
  /** Width of the floor on the crane. */
  nextWidth: number = BALANCE.maxWidth
  /** True while a released floor is falling; the crane waits for it. */
  falling = false
  /** Zero gravity: the falling floor still moves with the crane until a second tap stops it. */
  floating = false
  private angle = -Math.PI / 2
  private zone: number = BALANCE.perfectZone
  private speedMultiplier = 1
  private widenOnPerfect = 0
  private nextEventAt: number
  private rushReadyAt = 0
  private blessingDue = false
  private threatNext = true
  private readonly recent: EventKind[] = []
  private windStrength = 0
  private windAngle = 0
  private quakeLeft = 0
  private readonly rng: Rng

  /** `events: false` gives a plain run, for testing the basic rules. */
  constructor(rng: Rng, events = true) {
    this.rng = rng
    this.nextEventAt = events ? EVENTS.firstFloor : Infinity
    if (!events) this.rushReadyAt = Infinity
    this.floors = [{ x: (BALANCE.sceneWidth - BALANCE.maxWidth) / 2, width: BALANCE.maxWidth }]
  }

  /** Centre of the crane hook. */
  get craneX(): number {
    return BALANCE.sceneWidth / 2 + Math.sin(this.angle) * BALANCE.craneRange
  }

  get craneSpeed(): number {
    const speed = BALANCE.craneSpeed + this.floors.length * BALANCE.craneSpeedPerFloor
    return Math.min(BALANCE.craneSpeedMax, speed) * this.speedMultiplier
  }

  /** How far the wind has pushed the top of the tower right now. */
  get topOffset(): number {
    const sway = Math.min(EVENTS.windSwayMax, EVENTS.windSway + this.floors.length * EVENTS.windSwayPerFloor)
    return Math.sin(this.windAngle) * sway * this.windStrength
  }

  /** True while the event is really happening, not just announced. */
  active(kind: EventKind): boolean {
    return this.event?.kind === kind && !this.event.warning
  }

  /** Whether the next Rush Hour can already be earned. */
  get rushAvailable(): boolean {
    return !this.active('rush') && this.floors.length >= this.rushReadyAt
  }

  update(seconds: number): RunNews | null {
    if (this.phase === 'playing' && (!this.falling || this.floating)) this.angle += seconds * this.craneSpeed * (this.floating ? EVENTS.zeroGravityDrift : 1)
    const step = seconds / EVENTS.windEase
    this.windStrength = this.active('wind') ? Math.min(1, this.windStrength + step) : Math.max(0, this.windStrength - step)
    // Every storm starts from an upright tower.
    this.windAngle = this.windStrength > 0 ? this.windAngle + seconds * EVENTS.windSpeed : 0

    if (this.phase === 'quake') {
      this.quakeLeft -= seconds
      return this.quakeLeft <= 0 ? this.endQuake() : null
    }
    const e = this.event
    if (this.phase !== 'playing' || !e || e.timeLeft === Infinity) return null
    e.timeLeft = Math.max(0, e.timeLeft - seconds)
    // A floor already on its way down still counts.
    if (e.timeLeft > 0 || this.falling) return null
    return e.kind === 'rush' ? this.endRush() : this.endHeist()
  }

  /** Lets go of the floor, or stops a floating one. Returns false if a tap does nothing right now. */
  release(): boolean {
    if (this.phase !== 'playing') return false
    if (this.falling) {
      const stopped = this.floating
      this.floating = false
      return stopped
    }
    // Time is up: let the event end first, or fast tapping could keep a Rush Hour going forever.
    if (this.event?.timeLeft === 0) return false
    this.falling = true
    this.floating = this.active('zerog')
    this.drops++
    return true
  }

  /** Resolves the falling floor against the top of the tower. */
  land(): LandResult | null {
    if (!this.falling) return null
    this.falling = false
    this.floating = false
    if (this.active('rush')) return this.placeRush()

    const result = this.active('golden') ? this.resolveGolden() : this.resolve()
    if (result.kind === 'miss') return result
    if (this.active('twin') && result.kind !== 'saved') {
      result.extra = { ...result.floor }
      this.place(result.extra)
    }
    const perfect = result.kind === 'perfect'
    this.rushStreak = perfect ? this.rushStreak + 1 : 0
    if (this.event) this.advanceEvent(perfect)
    if (!this.event) this.nextEvent()
    this.settle()
    return result
  }

  /** Rush Hour: every floor is as wide as can be and lands straight, wherever it was dropped. */
  private placeRush(): LandResult {
    const floor = this.centred(BALANCE.maxWidth)
    this.place(floor, false)
    return { kind: 'placed', floor, cut: null }
  }

  /** A Perfect golden floor restores the full width. Anything else costs nothing. */
  private resolveGolden(): LandResult {
    const top = this.floors.at(-1)!
    const distance = Math.abs(this.craneX - this.topOffset - top.x - top.width / 2)
    if (this.autoPerfectLeft > 0 || distance <= this.zone) {
      this.nextWidth = BALANCE.maxWidth
      return this.resolve()
    }
    if (distance >= (top.width + this.nextWidth) / 2 - BALANCE.minOverlap) {
      return { kind: 'saved', lost: { x: this.craneX - this.nextWidth / 2, width: this.nextWidth } }
    }
    const floor = this.centred(this.nextWidth)
    this.place(floor)
    return { kind: 'placed', floor, cut: null }
  }

  private centred(width: number): Floor {
    const top = this.floors.at(-1)!
    return { x: top.x + top.width / 2 - width / 2, width }
  }

  private resolve(): LandResult {
    const top = this.floors.at(-1)!
    const topCentre = top.x + top.width / 2
    // Compare with where the swaying top is now, but store floors in calm-weather positions.
    const sway = this.topOffset
    const centre = this.craneX - sway
    const x = centre - this.nextWidth / 2

    if (this.autoPerfectLeft > 0) {
      this.autoPerfectLeft--
      return this.placePerfect(topCentre)
    }
    if (Math.abs(centre - topCentre) <= this.zone) return this.placePerfect(topCentre)

    this.combo = 0
    const left = Math.max(x, top.x)
    const right = Math.min(x + this.nextWidth, top.x + top.width)
    if (right - left <= BALANCE.minOverlap) {
      const lost = { x: x + sway, width: this.nextWidth }
      // Zero gravity is a treat: a floor that misses just floats away.
      if (this.active('zerog')) return { kind: 'saved', lost }
      if (this.shields > 0) {
        this.shields--
        return { kind: 'saved', lost }
      }
      this.phase = 'over'
      return { kind: 'miss', lost }
    }

    const floor = { x: left, width: right - left }
    // A widened floor can stick out on both sides; the bigger piece is the one that visibly falls.
    const cutLeft = left - x
    const cutRight = x + this.nextWidth - right
    const cut = cutLeft > cutRight ? { x: x + sway, width: cutLeft } : { x: right + sway, width: cutRight }
    this.place(floor)
    return { kind: 'placed', floor, cut: cut.width > 0 ? cut : null }
  }

  private placePerfect(centre: number): LandResult {
    this.combo++
    this.perfects++
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    const bonus = this.widenOnPerfect + (this.combo % BALANCE.widenEvery === 0 ? BALANCE.widenBy : 0)
    const width = Math.min(BALANCE.maxWidth, this.nextWidth + bonus)
    const widened = width > this.nextWidth
    const floor = { x: centre - width / 2, width }
    this.place(floor)
    return { kind: 'perfect', floor, widened }
  }

  private place(floor: Floor, keepWidth = true): void {
    const { blessingEvery } = BALANCE
    this.floors.push(floor)
    if (keepWidth) this.nextWidth = floor.width
    // Rebuilding after a collapse doesn't earn the same Blessing twice.
    if (Math.floor(this.floors.length / blessingEvery) > Math.floor(this.peak / blessingEvery)) this.blessingDue = true
    this.peak = Math.max(this.peak, this.floors.length)
  }

  /** Counts one drop towards the current event. */
  private advanceEvent(perfect: boolean): void {
    const e = this.event!
    e.dropsLeft--
    if (perfect) e.perfects++
    if (e.kind === 'contract') {
      if (!perfect) this.event = { ...blank('quake'), dropsLeft: 0, perfectsNeeded: 1 }
      else if (e.perfects >= e.perfectsNeeded) this.startRush()
      return
    }
    if (e.kind === 'heist') {
      if (perfect) this.endEvent()
      return
    }
    // The earthquake itself starts in settle().
    if (e.dropsLeft > 0 || e.kind === 'quake') return
    if (e.warning) Object.assign(e, { warning: false, dropsLeft: e.kind === 'wind' ? EVENTS.windDrops : EVENTS.darkDrops })
    else this.endEvent()
  }

  private nextEvent(): void {
    if (this.rushAvailable && this.rushStreak >= EVENTS.rushStreak) this.startRush()
    else if (this.floors.length >= this.nextEventAt) this.event = this.draw()
  }

  /** Picks the next event: threats and treats take turns, and none comes back too soon. */
  private draw(): TowerEvent {
    const possible = (kind: EventKind) => this.floors.length >= (EVENT_FROM_FLOOR[kind] ?? 0) && (kind !== 'golden' || this.nextWidth < EVENTS.goldenBelowWidth)
    // Wind goes first: it is the easiest threat to understand.
    const first = this.recent.length === 0
    const pool: EventKind[] = first ? ['wind'] : (this.threatNext ? THREATS : TREATS).filter(possible)
    const fresh = pool.filter((kind) => !this.recent.slice(-5).includes(kind))
    const from = fresh.length > 0 ? fresh : pool
    const kind = from[Math.floor(this.rng() * from.length)]!
    this.recent.push(kind)
    this.threatNext = !this.threatNext

    const e = blank(kind)
    switch (kind) {
      case 'wind':
        return { ...e, warning: true, dropsLeft: EVENTS.windWarning }
      case 'blackout':
      case 'fog':
        return { ...e, warning: true, dropsLeft: EVENTS.darkWarning }
      case 'quake':
        return {
          ...e,
          warning: true,
          dropsLeft: EVENTS.quakeWarning,
          perfectsNeeded: 1 + EVENTS.quakeHarderAt.filter((height) => this.floors.length >= height).length,
        }
      case 'heist':
        return { ...e, timeLeft: EVENTS.heistSeconds, perfectsNeeded: 1 }
      case 'zerog':
        return { ...e, dropsLeft: EVENTS.zeroGravityDrops }
      case 'twin':
        return { ...e, dropsLeft: EVENTS.twinDrops }
      case 'golden':
        return { ...e, dropsLeft: 1 }
      default:
        // A contract is only a warning until the player signs it.
        return { ...e, warning: true, perfectsNeeded: EVENTS.contractPerfects }
    }
  }

  /** After every change: what does the player have to deal with first? */
  private settle(): void {
    if (this.phase === 'over') return
    const e = this.event
    if (this.blessingDue && e?.kind !== 'rush') {
      this.blessingDue = false
      this.offer = this.roll()
      if (this.offer.length > 0) {
        this.phase = 'choosing'
        return
      }
      this.offer = null
    }
    this.phase = 'playing'
    if (e?.kind === 'quake' && e.dropsLeft <= 0) {
      e.warning = false
      this.phase = 'quake'
      this.quakeLeft = EVENTS.quakeSeconds
    } else if (e?.kind === 'contract' && e.warning) this.phase = 'contract'
  }

  /** Signs or turns down the Risky Contract on the table. */
  answerContract(sign: boolean): boolean {
    if (this.phase !== 'contract') return false
    if (sign) this.event!.warning = false
    else this.endEvent()
    this.settle()
    return true
  }

  private startRush(): void {
    this.event = { ...blank('rush'), timeLeft: EVENTS.rushSeconds }
    this.rushStreak = 0
  }

  private endRush(): RunNews {
    this.rushReadyAt = this.floors.length + EVENTS.rushCooldownFloors
    this.nextWidth = Math.min(BALANCE.maxWidth, this.nextWidth + EVENTS.rushBonusWidth)
    this.endEvent()
    this.settle()
    return { kind: 'rush-over' }
  }

  private endQuake(): RunNews {
    const held = this.event!.perfects >= this.event!.perfectsNeeded
    const lost = held ? [] : this.loseFloors(EVENTS.quakeLoss)
    if (lost.length > 0) this.nextWidth = this.floors.at(-1)!.width
    this.endEvent()
    this.settle()
    return { kind: 'quake-over', lost }
  }

  private endHeist(): RunNews {
    const lost = this.loseFloors(EVENTS.heistLoss)
    this.endEvent()
    this.settle()
    return { kind: 'stolen', lost }
  }

  /** Takes floors off the top. The lobby always stays. */
  private loseFloors(count: number): Floor[] {
    const lost = this.floors.splice(Math.max(1, this.floors.length - count))
    if (lost.length > 0) this.combo = this.rushStreak = 0
    return lost
  }

  private endEvent(): void {
    if ((THREATS as readonly EventKind[]).includes(this.event!.kind)) this.survived++
    this.event = null
    this.nextEventAt = this.floors.length + EVENTS.gapMin + Math.floor(this.rng() * EVENTS.gapRandom)
  }

  private roll(): TowerBlessing[] {
    // A Safety Net does nothing at the shield limit, so don't offer one then.
    const pool = TOWER_BLESSINGS.filter((b) => b.effect.kind !== 'shield' || this.shields < BALANCE.maxShields)
    const ids = rollOffer(pool, this.stacks, BALANCE.blessingChoices, this.rng).map((b) => b.id)
    return ids.map((id) => pool.find((b) => b.id === id)!)
  }

  /** Blessings taken so far, in config order. */
  taken(): { id: string; name: string; rarity: string; stacks: number }[] {
    return TOWER_BLESSINGS.filter((b) => this.stacks[b.id]).map((b) => ({ id: b.id, name: b.name, rarity: b.rarity, stacks: this.stacks[b.id]! }))
  }

  reroll(): boolean {
    if (this.phase !== 'choosing' || this.rerollsLeft <= 0) return false
    this.rerollsLeft--
    this.offer = this.roll()
    return true
  }

  choose(id: string): boolean {
    const blessing = this.phase === 'choosing' ? this.offer?.find((b) => b.id === id) : undefined
    if (!blessing) return false
    this.stacks[id] = (this.stacks[id] ?? 0) + 1
    const e = blessing.effect
    if (e.kind === 'perfectZone') this.zone += e.add
    else if (e.kind === 'craneSpeed') this.speedMultiplier *= e.mul
    else if (e.kind === 'shield') this.shields = Math.min(BALANCE.maxShields, this.shields + e.count)
    else if (e.kind === 'widenNow') this.nextWidth = Math.min(BALANCE.maxWidth, this.nextWidth * e.mul)
    else if (e.kind === 'autoPerfect') this.autoPerfectLeft += e.floors
    else this.widenOnPerfect += e.by
    this.offer = null
    this.settle()
    return true
  }
}

function blank(kind: EventKind): TowerEvent {
  return { kind, warning: false, dropsLeft: Infinity, timeLeft: Infinity, perfects: 0, perfectsNeeded: 0 }
}
