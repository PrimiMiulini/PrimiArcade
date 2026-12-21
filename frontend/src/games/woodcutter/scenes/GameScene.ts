import Phaser from 'phaser'
import { BALANCE } from '../config/balance'
import type { Branch, Side } from '../core/branches'
import { createWoodcutterTextures, PALETTE, playerTextures, TEXTURES, TRUNK_SCALE } from '../art/sprites'

/** Internal resolution. The canvas scales up by whole-ish steps with crisp pixels. */
export const GAME_WIDTH = 180
export const GAME_HEIGHT = 320

const CENTER_X = GAME_WIDTH / 2
const GROUND_Y = 284
const STUMP_H = 8 * TRUNK_SCALE
const SEG_H = 15 * TRUNK_SCALE
const TRUNK_W = 14 * TRUNK_SCALE
const TREE_BASE_Y = GROUND_Y - STUMP_H
const PLAYER_SCALE = 2
const PLAYER_GAP = 2

export interface SceneHooks {
  /** Called every frame with the elapsed milliseconds (already clamped). */
  onFrame(deltaMs: number): void
  /** Called once textures and objects exist. */
  onReady(): void
  reducedMotion(): boolean
}

/**
 * Draws a run: background, tree, branches, woodcutter and effects. It never
 * decides game rules; the host tells it what happened.
 */
export class GameScene extends Phaser.Scene {
  private hooks!: SceneHooks
  private sky!: Phaser.GameObjects.Rectangle
  private treeLayer!: Phaser.GameObjects.Container
  private segments: Phaser.GameObjects.Image[] = []
  private branches: Phaser.GameObjects.Image[] = []
  private player!: Phaser.GameObjects.Image
  private grave!: Phaser.GameObjects.Image
  private chips!: Phaser.GameObjects.Particles.ParticleEmitter
  private leaves!: Phaser.GameObjects.Particles.ParticleEmitter
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter
  private flyingLog!: Phaser.GameObjects.Image
  private flyingBranch!: Phaser.GameObjects.Image
  private chopTimer: Phaser.Time.TimerEvent | null = null
  /** Which trunk texture the bottom segment uses; flips each chop so the bark scrolls. */
  private trunkPhase = 0
  private frames = playerTextures('axel')
  private shieldRing!: Phaser.GameObjects.Rectangle

  constructor() {
    super('woodcutter-game')
  }

  init(data: { hooks: SceneHooks }): void {
    this.hooks = data.hooks
  }

  create(): void {
    createWoodcutterTextures(this)
    this.drawBackground()

    this.treeLayer = this.add.container(0, 0)
    for (let i = 0; i < BALANCE.visibleSegments + 1; i++) {
      const seg = this.add.image(CENTER_X, 0, TEXTURES.trunkA).setOrigin(0.5, 1)
      const branch = this.add.image(0, 0, TEXTURES.branch).setOrigin(0, 0).setVisible(false)
      this.segments.push(seg)
      this.branches.push(branch)
      this.treeLayer.add([seg, branch])
    }
    this.add.image(CENTER_X, GROUND_Y, TEXTURES.stump).setOrigin(0.5, 1)

    this.player = this.add.image(0, GROUND_Y, this.frames.idle).setOrigin(0.5, 1).setScale(PLAYER_SCALE)
    this.shieldRing = this.add
      .rectangle(0, GROUND_Y - 20, 40, 44)
      .setStrokeStyle(2, 0x6ee7c8, 0.9)
      .setVisible(false)
    this.grave = this.add.image(0, GROUND_Y, TEXTURES.grave).setOrigin(0.5, 1).setScale(PLAYER_SCALE).setVisible(false)

    this.flyingLog = this.add.image(0, 0, TEXTURES.trunkA).setVisible(false)
    this.flyingBranch = this.add.image(0, 0, TEXTURES.branch).setVisible(false)

    const burst = (texture: string, tint?: number) =>
      this.add.particles(0, 0, texture, {
        emitting: false,
        lifespan: { min: 250, max: 500 },
        speed: { min: 50, max: 140 },
        angle: { min: 200, max: 340 },
        gravityY: 400,
        quantity: 1,
        tint,
      })
    this.chips = burst(TEXTURES.chip)
    this.leaves = burst(TEXTURES.leaf)
    this.sparks = burst(TEXTURES.spark)

    this.placePlayer('left')
    this.hooks.onReady()
  }

  update(_time: number, delta: number): void {
    // A long frame (tab switch, debugger) must not drain seconds off the clock at once.
    this.hooks.onFrame(Math.min(delta, 100))
  }

  private drawBackground(): void {
    this.sky = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x10172b).setOrigin(0, 0)
    const g = this.add.graphics()
    // Stars, placed by a fixed pattern so they never flicker between runs.
    g.fillStyle(PALETTE.w!, 0.6)
    for (let i = 0; i < 26; i++) {
      const x = (i * 67 + 13) % GAME_WIDTH
      const y = (i * 41 + 7) % 150
      g.fillRect(x, y, 1, 1)
    }
    // Moon.
    g.fillStyle(0xf6e7b0, 1)
    g.fillRect(140, 26, 14, 14)
    g.fillRect(138, 28, 18, 10)
    g.fillStyle(0xd8c78f, 1)
    g.fillRect(144, 30, 3, 3)
    // Far and near forest silhouettes.
    const pines = (baseY: number, color: number, step: number, offset: number) => {
      g.fillStyle(color, 1)
      for (let x = -offset; x < GAME_WIDTH + step; x += step) {
        const h = 26 + ((x * 7 + offset) % 18)
        for (let row = 0; row < h; row += 2) {
          const half = Math.floor((row / h) * (step * 0.55)) + 1
          g.fillRect(x - half, baseY - h + row, half * 2, 2)
        }
      }
      g.fillRect(0, baseY, GAME_WIDTH, GROUND_Y - baseY)
    }
    pines(236, 0x13293a, 22, 5)
    pines(262, PALETTE.L!, 28, 14)
    // Ground.
    g.fillStyle(0x234a2f, 1)
    g.fillRect(0, GROUND_Y, GAME_WIDTH, 4)
    g.fillStyle(0x3a2a1e, 1)
    g.fillRect(0, GROUND_Y + 4, GAME_WIDTH, GAME_HEIGHT - GROUND_Y - 4)
    g.fillStyle(0x4a3626, 1)
    for (let x = 3; x < GAME_WIDTH; x += 11) g.fillRect(x, GROUND_Y + 10 + (x % 3) * 6, 3, 2)
  }

  setSky(color: number): void {
    this.sky.setFillStyle(color)
  }

  /** Lays the tree out from the bottom. `dropFrom` > 0 starts it that many pixels higher, then lets it fall. */
  renderTree(tree: readonly Branch[], animateDrop: boolean): void {
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i]!
      const branch = this.branches[i]!
      const bottom = TREE_BASE_Y - i * SEG_H
      seg.setY(bottom).setTexture((i + this.trunkPhase) % 2 === 0 ? TEXTURES.trunkA : TEXTURES.trunkB)
      const side = tree[i] ?? null
      branch.setVisible(side !== null)
      if (side) {
        branch.setFlipX(side === 'left')
        branch.setY(bottom - SEG_H + 2)
        branch.setX(side === 'right' ? CENTER_X + TRUNK_W / 2 - 2 : CENTER_X - TRUNK_W / 2 + 2 - branch.width)
      }
    }
    this.tweens.killTweensOf(this.treeLayer)
    if (animateDrop && !this.hooks.reducedMotion()) {
      this.treeLayer.y = -SEG_H
      this.tweens.add({ targets: this.treeLayer, y: 0, duration: 70, ease: 'Quad.easeIn' })
    } else {
      this.treeLayer.y = 0
    }
  }

  private placePlayer(side: Side): void {
    const offset = TRUNK_W / 2 + PLAYER_GAP + (this.player.width * PLAYER_SCALE) / 2
    const x = side === 'left' ? CENTER_X - offset : CENTER_X + offset
    this.player.setX(x).setFlipX(side === 'right')
    this.grave.setX(x)
    this.shieldRing.setX(x)
  }

  /** Resets visuals for a fresh run. */
  resetView(tree: readonly Branch[], side: Side, sky: number, characterId: string): void {
    this.cameras.main.resetFX()
    this.trunkPhase = 0
    this.frames = playerTextures(characterId)
    this.player.setVisible(true).setTexture(this.frames.idle).clearTint()
    this.grave.setVisible(false)
    this.flyingLog.setVisible(false)
    this.flyingBranch.setVisible(false)
    this.placePlayer(side)
    this.setSky(sky)
    this.renderTree(tree, false)
  }

  playChop(side: Side, tree: readonly Branch[], cutBranch: Branch, shielded: boolean): void {
    this.placePlayer(side)
    this.player.setTexture(this.frames.chop)
    this.chopTimer?.remove()
    this.chopTimer = this.time.delayedCall(90, () => this.player.setTexture(this.frames.idle))

    // The cut log flies away from the axe.
    const dir = side === 'left' ? 1 : -1
    const logY = TREE_BASE_Y - SEG_H / 2
    this.trunkPhase = (this.trunkPhase + 1) % 2
    this.launch(this.flyingLog, CENTER_X, logY, dir, this.trunkPhase % 2 === 0 ? TEXTURES.trunkB : TEXTURES.trunkA)
    if (cutBranch) {
      const bx = cutBranch === 'right' ? CENTER_X + TRUNK_W / 2 + 20 : CENTER_X - TRUNK_W / 2 - 20
      this.flyingBranch.setFlipX(cutBranch === 'left')
      this.launch(this.flyingBranch, bx, logY - 6, dir, TEXTURES.branch)
    }

    const hitX = CENTER_X - dir * (TRUNK_W / 2)
    this.chips.explode(6, hitX, logY)
    if (cutBranch) this.leaves.explode(6, hitX + dir * 20, logY - 6)
    if (shielded) {
      this.sparks.explode(14, hitX, logY - SEG_H)
      this.flash(0x6ee7c8)
    }

    this.renderTree(tree, true)
  }

  private launch(obj: Phaser.GameObjects.Image, x: number, y: number, dir: number, texture: string): void {
    this.tweens.killTweensOf(obj)
    obj.setTexture(texture).setPosition(x, y).setAngle(0).setAlpha(1).setVisible(true)
    if (this.hooks.reducedMotion()) {
      this.tweens.add({ targets: obj, alpha: 0, duration: 120, onComplete: () => obj.setVisible(false) })
      return
    }
    this.tweens.add({
      targets: obj,
      x: x + dir * 110,
      y: y - 30,
      angle: dir * 160,
      alpha: 0,
      duration: 320,
      ease: 'Quad.easeOut',
      onComplete: () => obj.setVisible(false),
    })
  }

  /** Shows or hides the shield outline around the woodcutter. */
  setShield(count: number): void {
    this.shieldRing.setVisible(count > 0 && this.player.visible)
  }

  /** A skill was used: a short coloured burst so the player sees it fired. */
  playSkill(color: number, clearedBranches: boolean): void {
    this.flash(color)
    if (clearedBranches) this.leaves.explode(16, CENTER_X, TREE_BASE_Y - SEG_H * 2)
    this.sparks.explode(10, this.player.x, GROUND_Y - 30)
  }

  playDeath(side: Side): void {
    this.placePlayer(side)
    this.shieldRing.setVisible(false)
    this.chopTimer?.remove()
    this.player.setVisible(false)
    this.grave.setVisible(true)
    this.flash(0xe0475b)
    if (!this.hooks.reducedMotion()) this.cameras.main.shake(220, 0.012)
  }

  private flash(color: number): void {
    if (this.hooks.reducedMotion()) return
    const c = Phaser.Display.Color.IntegerToColor(color)
    this.cameras.main.flash(160, c.red, c.green, c.blue)
  }
}
