import Phaser from 'phaser'
import { startMusic, stopMusic } from '@/app/services/music'
import { playSfx, unlockAudio } from '@/app/services/sfx'
import type { Side } from './core/branches'
import { randomSeed, seededRng } from './core/rng'
import { getBlessing, type Rarity } from './config/blessings'
import type { BuffKind } from './core/effects'
import { type EndReason, type RunPhase, WoodcutterRun } from './core/run'
import { milestonesCrossed } from './core/economy'
import { buildRunSetup, type RunSetup } from './loadout'
import { settleRun, type Settlement } from './progress'
import { GAME_HEIGHT, GAME_WIDTH, GameScene } from './scenes/GameScene'
import { recordRun, type RunSummary } from './records'

/** What the Vue page needs to draw the HUD and overlays. */
export interface RunSnapshot {
  phase: RunPhase
  score: number
  chops: number
  combo: number
  maxCombo: number
  timeLeft: number
  maxTime: number
  stageNumber: number
  stageName: string
  shieldsLeft: number
  characterId: string
  activeName: string
  activeReady: boolean
  /** 0..1, how far the Active cooldown has recovered. */
  activeProgress: number
  activeCooldownMs: number
  ultimateName: string
  ultimateReady: boolean
  /** 0..1 Ultimate charge. */
  ultimateProgress: number
  buffs: { kind: BuffKind; remainingMs: number; source: string }[]
  offer: { cards: OfferCard[]; rerollsLeft: number } | null
  /** Blessings taken this run, with stack counts. */
  blessings: { id: string; name: string; rarity: Rarity; stacks: number }[]
}

export interface OfferCard {
  id: string
  name: string
  rarity: Rarity
  description: string
  /** Times already taken this run. */
  stacks: number
  maxStacks: number
}

export interface RunOutcome {
  summary: RunSummary
  characterId: string
  relics: string[]
  blessings: RunSnapshot['blessings']
  settlement: Settlement
  reason: EndReason
  previousBest: number
  newBest: boolean
}

export interface HostCallbacks {
  onUpdate(snapshot: RunSnapshot): void
  onStageChange(stageNumber: number, name: string): void
  onGameOver(outcome: RunOutcome): void
  onSkill?(name: string, kind: 'active' | 'ultimate'): void
  /** A score milestone was reached during the run (its reward is paid at the end). */
  onMilestone?(score: number, gold: number, soul: number): void
  reducedMotion(): boolean
}

/**
 * Bridges the Vue page and the Phaser scene. It owns the current run, turns
 * input into rule calls, tells the scene what to animate, and saves the
 * result. One Phaser game lives for the whole page visit; retry swaps the run.
 */
export class WoodcutterHost {
  private readonly game: Phaser.Game
  private scene: GameScene | null = null
  private run!: WoodcutterRun
  private setup!: RunSetup
  private readonly setupFactory: () => RunSetup
  private readonly callbacks: HostCallbacks
  private lastPhase: RunPhase | null = null

  constructor(parent: HTMLElement, callbacks: HostCallbacks, options: { setup?: () => RunSetup } = {}) {
    this.callbacks = callbacks
    this.setupFactory = options.setup ?? (() => buildRunSetup())
    this.newRun()
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
      pixelArt: true,
      backgroundColor: '#10172b',
      banner: false,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: false, touch: false, gamepad: false },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: [],
    })
    this.game.scene.add('woodcutter-game', GameScene, true, {
      hooks: {
        onFrame: (dt: number) => this.frame(dt),
        onReady: () => this.sceneReady(),
        reducedMotion: () => this.callbacks.reducedMotion(),
      },
    })
  }

  private newRun(): void {
    this.setup = this.setupFactory()
    this.run = new WoodcutterRun({ rng: seededRng(randomSeed()), stats: this.setup.stats, skills: this.setup.skills })
  }

  private resetScene(): void {
    this.scene?.resetView(this.run.tree, this.run.side, this.run.stage.sky, this.setup.character.id)
    this.scene?.setShield(this.run.shieldsLeft)
  }

  private sceneReady(): void {
    this.scene = this.game.scene.getScene('woodcutter-game') as GameScene
    this.resetScene()
    this.emit()
  }

  get phase(): RunPhase {
    return this.run.phase
  }

  /** Starts a ready run. Returns false if the run is not waiting to start. */
  start(): boolean {
    unlockAudio()
    const started = this.run.start()
    if (started) this.emit()
    return started
  }

  chop(side: Side): void {
    unlockAudio()
    if (this.run.phase === 'ready') this.start()
    const scoreBefore = this.run.score
    const result = this.run.chop(side)
    if (result.kind === 'ignored') return
    if (result.kind === 'dead') {
      this.scene?.playDeath(result.side)
      playSfx('hit')
      this.finish()
      return
    }
    this.scene?.playChop(result.side, this.run.tree, result.cutBranch, result.shielded)
    this.scene?.setShield(this.run.shieldsLeft)
    playSfx(result.shielded ? 'shield' : result.cutBranch ? 'branch' : 'chop')
    if (result.stageChanged) {
      this.scene?.setSky(this.run.stage.sky)
      playSfx('stage')
      this.callbacks.onStageChange(this.run.stage.number, this.run.stage.name)
    }
    for (const m of milestonesCrossed(scoreBefore, this.run.score)) this.callbacks.onMilestone?.(m.score, m.gold, m.soul)
    if (this.run.phase === 'choosing') playSfx('record')
    this.emit()
  }

  useActive(): boolean {
    unlockAudio()
    if (!this.run.useActive()) return false
    this.afterSkill(this.run.skills!.active.name, 'active', 0x6ee7c8)
    return true
  }

  useUltimate(): boolean {
    unlockAudio()
    if (!this.run.useUltimate()) return false
    this.afterSkill(this.run.skills!.ultimate.name, 'ultimate', 0x9b6bff)
    return true
  }

  private afterSkill(name: string, kind: 'active' | 'ultimate', color: number): void {
    const effects = kind === 'active' ? this.run.skills!.active.effects : this.run.skills!.ultimate.effects
    const cleared = effects.some((e) => e.kind === 'clearBranches')
    this.scene?.playSkill(color, cleared)
    if (cleared) this.scene?.renderTree(this.run.tree, false)
    this.scene?.setShield(this.run.shieldsLeft)
    playSfx(kind === 'ultimate' ? 'stage' : 'shield')
    this.callbacks.onSkill?.(name, kind)
    this.emit()
  }

  chooseBlessing(id: string): boolean {
    const pick = this.run.chooseBlessing(id)
    if (!pick) return false
    playSfx('click')
    if (pick.effects?.some((e) => e.kind === 'clearBranches')) this.scene?.renderTree(this.run.tree, false)
    this.scene?.setShield(this.run.shieldsLeft)
    this.emit()
    return true
  }

  rerollBlessings(): boolean {
    if (!this.run.rerollOffer()) return false
    playSfx('click')
    this.emit()
    return true
  }

  pause(): void {
    if (this.run.pause()) this.emit()
  }

  resume(): void {
    unlockAudio()
    if (this.run.resume()) this.emit()
  }

  /** Throws away the current run and shows a fresh one, ready to start. */
  restart(): void {
    this.newRun()
    this.resetScene()
    this.emit()
  }

  destroy(): void {
    stopMusic()
    this.scene = null
    this.game.destroy(true)
  }

  private frame(dt: number): void {
    if (this.run.phase !== 'playing') return
    if (this.run.tick(dt)) {
      this.scene?.playDeath(this.run.side)
      playSfx('hit')
      this.finish()
      return
    }
    this.emit()
  }

  private finish(): void {
    const run = this.run
    const summary: RunSummary = {
      score: run.score,
      chops: run.chops,
      maxCombo: run.maxCombo,
      stage: run.stage.number,
      durationMs: Math.round(run.elapsedMs),
      endReason: run.endReason ?? 'branch',
      characterId: this.setup.character.id,
      playedAt: new Date().toISOString(),
    }
    const saved = recordRun(summary)
    const settlement = settleRun({
      characterId: this.setup.character.id,
      score: run.score,
      chops: run.chops,
      maxCombo: run.maxCombo,
      stage: run.stage.number,
      goldMultiplier: run.stats.goldMultiplier,
      relicsEquipped: this.setup.relics.length,
      tookLegendary: Object.keys(run.blessingStacks).some((id) => getBlessing(id)?.rarity === 'legendary'),
      blessingIds: Object.keys(run.blessingStacks),
      totalRuns: saved.records.totalRuns,
      totalChops: saved.records.totalChops,
    })
    if (saved.newBest && summary.score > 0) playSfx('record')
    this.emit()
    this.callbacks.onGameOver({ summary, characterId: this.setup.character.id, relics: this.setup.relics.map((r) => r.name), blessings: this.blessingList(), settlement, reason: summary.endReason, previousBest: saved.previousBest, newBest: saved.newBest && summary.score > 0 })
  }

  private blessingList(): RunSnapshot['blessings'] {
    return Object.entries(this.run.blessingStacks).flatMap(([id, stacks]) => {
      const b = getBlessing(id)
      return b ? [{ id, name: b.name, rarity: b.rarity, stacks }] : []
    })
  }

  /** Music plays only while chopping; pauses, offers and Game Over are quiet. */
  private syncMusic(): void {
    if (this.run.phase === 'playing') startMusic()
    else stopMusic()
  }

  private emit(): void {
    const r = this.run
    if (r.phase !== this.lastPhase) {
      this.lastPhase = r.phase
      this.syncMusic()
    }
    this.callbacks.onUpdate({
      phase: r.phase,
      score: r.score,
      chops: r.chops,
      combo: r.combo,
      maxCombo: r.maxCombo,
      timeLeft: r.timeLeft,
      maxTime: r.stats.maxTime,
      stageNumber: r.stage.number,
      stageName: r.stage.name,
      shieldsLeft: r.shieldsLeft,
      characterId: this.setup.character.id,
      activeName: this.setup.skills.active.name,
      activeReady: r.activeReady,
      activeProgress: 1 - r.activeCooldownMs / r.activeCooldownTotalMs,
      activeCooldownMs: r.activeCooldownMs,
      ultimateName: this.setup.skills.ultimate.name,
      ultimateReady: r.ultimateReady,
      ultimateProgress: r.ultimateCharge / this.setup.skills.ultimate.chargeChops,
      buffs: r.buffs.map((b) => ({ kind: b.kind, remainingMs: b.remainingMs, source: b.source })),
      offer: r.offer
        ? {
            rerollsLeft: r.offer.rerollsLeft,
            cards: r.offer.cards.map((c) => ({
              id: c.id,
              name: c.name,
              rarity: c.rarity,
              description: c.description,
              stacks: r.blessingStacks[c.id] ?? 0,
              maxStacks: c.maxStacks,
            })),
          }
        : null,
      blessings: this.blessingList(),
    })
  }
}
