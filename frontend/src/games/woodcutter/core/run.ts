import { BALANCE } from '../config/balance'
import { BLESSING_CHOICES, BLESSINGS, FREE_REROLLS_PER_RUN, type BlessingDef } from '../config/blessings'
import { rollOffer } from './blessings'
import { BranchGenerator, type Branch, type Side } from './branches'
import type { Buff, SkillEffect } from './effects'
import { applyModifiers, type StatModifier } from './modifiers'
import { seededRng, type Rng } from './rng'
import { stageForChops, type Stage } from './stages'

/**
 * One Woodcutter run as plain state and rules, with no rendering or input
 * code. The Phaser scene draws it and the Vue page shows its numbers; tests
 * drive it directly with a seeded RNG and fake time.
 */

/** 'choosing' = a Blessing offer is on screen; the clock and chopping wait for a pick. */
export type RunPhase = 'ready' | 'playing' | 'paused' | 'choosing' | 'over'
export type EndReason = 'branch' | 'timeout'

/** Numbers a run is played with. Characters, Relics and Blessings change these (later phases). */
export interface RunStats {
  startTime: number
  maxTime: number
  timeBonusPerChop: number
  stageClearBonus: number
  comboWindowMs: number
  /** Multiplies the stage's timer drain. Below 1 makes the clock slower. */
  drainMultiplier: number
  /** Multiplies score gained per chop (rounded down, minimum 1). */
  scoreMultiplier: number
  /** Branch hits absorbed before the run ends. */
  shields: number
  /** Multiplies the Active skill's cooldown. */
  cooldownMultiplier: number
  /** Ultimate charge gained per chop. */
  ultimateChargeRate: number
  /** Multiplies Gold earned from the run (Phase 6 economy). */
  goldMultiplier: number
}

export function baseStats(): RunStats {
  return {
    startTime: BALANCE.startTime,
    maxTime: BALANCE.maxTime,
    timeBonusPerChop: BALANCE.timeBonusPerChop,
    stageClearBonus: BALANCE.stageClearBonus,
    comboWindowMs: BALANCE.comboWindowMs,
    drainMultiplier: 1,
    scoreMultiplier: 1,
    shields: 0,
    cooldownMultiplier: 1,
    ultimateChargeRate: 1,
    goldMultiplier: 1,
  }
}

export type ChopResult =
  | { kind: 'ignored' }
  | {
      kind: 'chop'
      side: Side
      gained: number
      /** The branch that was cut away with the bottom segment, if any. */
      cutBranch: Branch
      stageChanged: boolean
      /** A shield broke a branch instead of ending the run. */
      shielded: boolean
    }
  | { kind: 'dead'; side: Side; reason: EndReason }

/** A Blessing offer waiting for the player. */
export interface BlessingOffer {
  cards: BlessingDef[]
  rerollsLeft: number
}

export interface RunSkills {
  active: { name: string; cooldownMs: number; effects: readonly SkillEffect[] }
  ultimate: { name: string; chargeChops: number; effects: readonly SkillEffect[] }
}

export interface RunOptions {
  rng: Rng
  stats?: RunStats
  skills?: RunSkills
  /** Blessing pool; defaults to every Blessing. Pass [] to turn offers off. */
  blessings?: readonly BlessingDef[]
}

export class WoodcutterRun {
  /** Stats in effect now: the run's starting stats plus Blessings taken. */
  stats: RunStats
  /** Stats the run started with (character, Relics). Blessings stack on top. */
  readonly startStats: RunStats
  phase: RunPhase = 'ready'
  score = 0
  chops = 0
  combo = 0
  maxCombo = 0
  timeLeft: number
  /** Milliseconds spent in the playing phase (pauses don't count). */
  elapsedMs = 0
  side: Side = 'left'
  /** Tree segments from the bottom (head height) up. */
  tree: Branch[] = []
  stage: Stage
  shieldsLeft: number
  endReason: EndReason | null = null
  readonly skills: RunSkills | null
  /** Milliseconds until the Active skill can be used again. */
  activeCooldownMs = 0
  /** Length of the cooldown that is running, for progress bars. */
  activeCooldownTotalMs = 1
  /** Chops collected toward the Ultimate. */
  ultimateCharge = 0
  buffs: Buff[] = []
  offer: BlessingOffer | null = null
  /** Blessing id -> times taken this run. */
  blessingStacks: Record<string, number> = {}
  rerollsLeft = FREE_REROLLS_PER_RUN

  private readonly branches: BranchGenerator
  private readonly offerRng: Rng
  private readonly blessingPool: readonly BlessingDef[]
  private blessingMods: StatModifier[] = []
  private lastChopAt = -Infinity

  constructor(options: RunOptions) {
    this.startStats = options.stats ?? baseStats()
    this.stats = { ...this.startStats }
    this.skills = options.skills ?? null
    this.branches = new BranchGenerator(options.rng)
    // A separate stream so Blessing rolls never change the tree a seed produces.
    this.offerRng = seededRng(Math.floor(options.rng() * 2 ** 32))
    this.blessingPool = options.blessings ?? BLESSINGS
    this.timeLeft = this.stats.startTime
    this.shieldsLeft = this.stats.shields
    this.stage = stageForChops(0)
    this.buildTree()
  }

  private buildTree(): void {
    this.branches.reset()
    this.tree = []
    for (let i = 0; i < BALANCE.visibleSegments; i++) {
      this.tree.push(i < BALANCE.safeStartSegments ? null : this.branches.next(this.stage))
    }
  }

  start(): boolean {
    if (this.phase !== 'ready') return false
    this.phase = 'playing'
    return true
  }

  pause(): boolean {
    if (this.phase !== 'playing') return false
    this.phase = 'paused'
    return true
  }

  resume(): boolean {
    if (this.phase !== 'paused') return false
    this.phase = 'playing'
    return true
  }

  /** Advances the clock. Returns true if this tick ended the run. */
  tick(dtMs: number): boolean {
    if (this.phase !== 'playing' || dtMs <= 0) return false
    this.elapsedMs += dtMs
    this.timeLeft -= (dtMs / 1000) * this.currentDrain()
    this.activeCooldownMs = Math.max(0, this.activeCooldownMs - dtMs)
    if (this.buffs.length) {
      for (const b of this.buffs) b.remainingMs -= dtMs
      this.buffs = this.buffs.filter((b) => b.remainingMs > 0)
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0
      this.end('timeout')
      return true
    }
    return false
  }

  chop(side: Side): ChopResult {
    if (this.phase !== 'playing') return { kind: 'ignored' }
    this.side = side
    let shielded = false

    // Stepping into a branch at head height.
    if (this.tree[0] === side) {
      if (!this.useShield()) return this.end('branch', side)
      shielded = true
    }

    const cutBranch = this.tree.shift() ?? null
    this.tree.push(this.branches.next(this.stage))

    const inWindow = this.elapsedMs - this.lastChopAt <= this.stats.comboWindowMs || this.hasBuff('comboLock')
    this.combo = inWindow ? this.combo + 1 : 1
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    this.lastChopAt = this.elapsedMs
    this.chops += 1
    const comboBonus = Math.min(BALANCE.comboBonusCap, Math.floor(this.combo / BALANCE.comboStep))
    const gained = Math.max(1, Math.floor((1 + comboBonus) * this.currentScoreMultiplier()))
    this.score += gained
    if (this.skills) {
      this.ultimateCharge = Math.min(this.skills.ultimate.chargeChops, this.ultimateCharge + this.stats.ultimateChargeRate)
    }
    this.addTime(this.stats.timeBonusPerChop)

    const next = stageForChops(this.chops)
    const stageChanged = next.number !== this.stage.number
    if (stageChanged) {
      this.stage = next
      this.addTime(this.stats.stageClearBonus)
    }

    // The tree drops one segment: a branch now at head height on our side hits us.
    if (this.tree[0] === side) {
      if (!this.useShield()) return this.end('branch', side)
      shielded = true
    }

    if (this.chops % BALANCE.blessingEvery === 0) this.openOffer()

    return { kind: 'chop', side, gained, cutBranch, stageChanged, shielded }
  }

  /** Shows a Blessing offer and holds the run until one is picked. */
  private openOffer(): void {
    const cards = rollOffer(this.blessingPool, this.blessingStacks, BLESSING_CHOICES, this.offerRng)
    if (cards.length === 0) return
    this.offer = { cards, rerollsLeft: this.rerollsLeft }
    this.phase = 'choosing'
  }

  /** Swaps all cards for new ones. Free, limited per run. */
  rerollOffer(): boolean {
    if (this.phase !== 'choosing' || !this.offer || this.rerollsLeft <= 0) return false
    this.rerollsLeft -= 1
    const cards = rollOffer(this.blessingPool, this.blessingStacks, BLESSING_CHOICES, this.offerRng)
    this.offer = { cards, rerollsLeft: this.rerollsLeft }
    return true
  }

  /** Takes one of the offered Blessings and resumes play. */
  chooseBlessing(id: string): BlessingDef | null {
    if (this.phase !== 'choosing' || !this.offer) return null
    const pick = this.offer.cards.find((c) => c.id === id)
    if (!pick) return null
    this.blessingStacks[pick.id] = (this.blessingStacks[pick.id] ?? 0) + 1
    if (pick.modifiers) {
      this.blessingMods.push(...pick.modifiers)
      this.stats = applyModifiers(this.startStats, this.blessingMods)
      this.timeLeft = Math.min(this.timeLeft, this.stats.maxTime)
    }
    if (pick.effects) this.applyEffects(pick.effects, pick.name)
    this.offer = null
    this.phase = 'playing'
    return pick
  }

  /** Timer drain right now: stage speed x run stats x active buffs. 0 while frozen. */
  currentDrain(): number {
    if (this.hasBuff('freezeTimer')) return 0
    let drain = this.stage.drain * this.stats.drainMultiplier
    for (const b of this.buffs) if (b.kind === 'drainMul') drain *= b.value
    return drain
  }

  currentScoreMultiplier(): number {
    let mul = this.stats.scoreMultiplier
    for (const b of this.buffs) if (b.kind === 'scoreMul') mul *= b.value
    return mul
  }

  hasBuff(kind: Buff['kind']): boolean {
    return this.buffs.some((b) => b.kind === kind)
  }

  get activeReady(): boolean {
    return this.skills !== null && this.activeCooldownMs <= 0
  }

  get ultimateReady(): boolean {
    return this.skills !== null && this.ultimateCharge >= this.skills.ultimate.chargeChops
  }

  /** Uses the Active skill. Returns false if not playing, no skill, or still cooling down. */
  useActive(): boolean {
    if (this.phase !== 'playing' || !this.skills || !this.activeReady) return false
    this.applyEffects(this.skills.active.effects, this.skills.active.name)
    this.activeCooldownMs = this.skills.active.cooldownMs * this.stats.cooldownMultiplier
    this.activeCooldownTotalMs = this.activeCooldownMs
    return true
  }

  /** Uses the Ultimate. Returns false unless it is fully charged. */
  useUltimate(): boolean {
    if (this.phase !== 'playing' || !this.skills || !this.ultimateReady) return false
    this.applyEffects(this.skills.ultimate.effects, this.skills.ultimate.name)
    this.ultimateCharge = 0
    return true
  }

  applyEffects(effects: readonly SkillEffect[], source: string): void {
    for (const e of effects) {
      switch (e.kind) {
        case 'addTime':
          this.addTime(e.seconds)
          break
        case 'clearBranches':
          // Removing branches can never create an unfair pair, so the tree stays fair.
          for (let i = 0; i < Math.min(e.count, this.tree.length); i++) this.tree[i] = null
          break
        case 'addShields':
          this.shieldsLeft = Math.max(this.shieldsLeft, Math.min(e.max, this.shieldsLeft + e.count))
          break
        case 'freezeTimer':
        case 'comboLock':
          this.addBuff({ kind: e.kind, value: 1, remainingMs: e.ms, source })
          break
        case 'drainMul':
        case 'scoreMul':
          this.addBuff({ kind: e.kind, value: e.value, remainingMs: e.ms, source })
          break
      }
    }
  }

  /** The same buff from the same source refreshes its duration instead of stacking. */
  private addBuff(buff: Buff): void {
    const existing = this.buffs.find((b) => b.kind === buff.kind && b.source === buff.source)
    if (existing) existing.remainingMs = Math.max(existing.remainingMs, buff.remainingMs)
    else this.buffs.push(buff)
  }

  /** Adds seconds to the clock, capped at the maximum. */
  addTime(seconds: number): void {
    this.timeLeft = Math.min(this.stats.maxTime, this.timeLeft + seconds)
  }

  private useShield(): boolean {
    if (this.shieldsLeft <= 0) return false
    this.shieldsLeft -= 1
    // The shield smashes the branch at head height so play can go on.
    this.tree[0] = null
    return true
  }

  private end(reason: EndReason, side: Side = this.side): ChopResult {
    this.phase = 'over'
    this.endReason = reason
    return { kind: 'dead', side, reason }
  }
}
