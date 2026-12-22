import type Phaser from 'phaser'
import { CHARACTERS, type CharacterDef } from '../config/characters'

/**
 * Original pixel art for Woodcutter, written as character grids and turned
 * into textures at boot. No image files are needed, and every sprite can be
 * edited right here. '.' is transparent; other characters index PALETTE.
 */

export const PALETTE: Record<string, number> = {
  k: 0x0b0f1c, // outline
  w: 0xf9fafb, // white
  s: 0xf2c08f, // skin
  h: 0x6b3b23, // hair / beard
  r: 0xc23a48, // shirt crimson
  R: 0x8e2333, // shirt shade
  b: 0x2b3f6b, // trousers
  B: 0x1c2a4a, // boots
  g: 0xe8be54, // gold
  G: 0xb48a2c, // gold shade
  m: 0xa5b4cc, // axe metal
  M: 0x6f7d96, // metal shade
  t: 0x8a5a33, // wood / handle
  T: 0x5e3a22, // bark dark
  y: 0xa8743f, // bark light
  l: 0x2f8a5a, // leaves
  L: 0x1b5745, // leaves dark (forest green)
  n: 0x6ee7c8, // mint
}

/** Woodcutter facing right, axe raised. 16x20. */
export const PLAYER_IDLE = [
  '.....kkkkk......',
  '....kgggggk.....',
  '...kgggggGGk....',
  '...kkkkkkkkk....',
  '....kssssk......',
  '....kskssk...mm.',
  '....kssssk..mMMk',
  '...khhhhhk..mMk.',
  '...kkhhhk...tk..',
  '..krrrrrrk..tk..',
  '.krrrrrrRRk.tk..',
  '.krRrrrrRRssk...',
  '.krRrrrrRRkk....',
  '.kssRrrrRk......',
  '..kkbbbbbk......',
  '...kbbbbbk......',
  '...kbbkbbk......',
  '...kbbkbbk......',
  '..kBBBkBBBk.....',
  '..kkkk.kkkk.....',
]

/** Woodcutter facing right, mid-swing with the axe level. 16x20. */
export const PLAYER_CHOP = [
  '.....kkkkk......',
  '....kgggggk.....',
  '...kgggggGGk....',
  '...kkkkkkkkk....',
  '....kssssk......',
  '....kskssk......',
  '....kssssk......',
  '...khhhhhk......',
  '...kkhhhk.......',
  '..krrrrrrk......',
  '.krrrrrrRRk...mm',
  '.krRrrrrRsstttMm',
  '.krRrrrrRRkkkkMm',
  '.kRRrrrrRk....mk',
  '..kkbbbbbk......',
  '...kbbbbbk......',
  '...kbbkbbk......',
  '...kbbkbbk......',
  '..kBBBkBBBk.....',
  '..kkkk.kkkk.....',
]

/** Gravestone shown when the run ends. 14x16. */
const GRAVE = [
  '....kkkkkk....',
  '...kmmmmmmk...',
  '..kmmmmmmmMk..',
  '..kmmkkkmmMk..',
  '..kmmmkmmmMk..',
  '..kmkkkkkmMk..',
  '..kmmmkmmmMk..',
  '..kmmmkmmmMk..',
  '..kmmmmmmmMk..',
  '..kmmmmmmmMk..',
  '..kMMMMMMMMk..',
  '.kkkkkkkkkkkk.',
  'kLLLLLLLLLLLLk',
  'klllllllllllLk',
  'kkkkkkkkkkkkkk',
  '..............',
]

/** One trunk segment, 14 pixels wide by 15 tall (drawn at 2x). */
const TRUNK_A = [
  'kTtttyytttttTk',
  'kTttyyttttttTk',
  'kTtttttTttttTk',
  'kTtttttTTtttTk',
  'kTttttttTtttTk',
  'kTtyttttttttTk',
  'kTtyyttttttTTk',
  'kTttytttttttTk',
  'kTtttttttyttTk',
  'kTttTtttyyttTk',
  'kTttTTttyttTTk',
  'kTtttTtttttTTk',
  'kTttttttttttTk',
  'kTtttttttTttTk',
  'kTttttttTTttTk',
]

const TRUNK_B = [
  'kTtttttttttTTk',
  'kTttttyttttTTk',
  'kTtttyyttttTTk',
  'kTttttytttttTk',
  'kTtTtttttttTTk',
  'kTtTTttttttTTk',
  'kTttTtttttttTk',
  'kTtttttttttyTk',
  'kTtttkkktttyTk',
  'kTttkTTTktttTk',
  'kTttkTTTktttTk',
  'kTtttkkkttttTk',
  'kTttttttttttTk',
  'kTtyttttTtttTk',
  'kTtyyttTTtttTk',
]

/** Branch pointing right from the trunk. 22x9. */
const BRANCH = [
  '.............kkkkkk...',
  '..........kkkLLLLLLk..',
  '.........klLLlllllLLk.',
  'kkkkkkkkkklllllnllllLk',
  'ttttyytttTklllllllLLLk',
  'tyytttttyTTkllllllLLk.',
  'ttttttTTTTTkkLLLLLLk..',
  'kkkkkkkkkkkk.kkkkkk...',
  '......................',
]

/** Stump at the base of the tree. 20x8. */
const STUMP = [
  '..kkkkkkkkkkkkkkkk..',
  '.kTtttyyttttttttTTk.',
  '.kTttttyttttTtttTTk.',
  'kTTtttttttttTTttTTTk',
  'kTTttyttttttttttTTTk',
  'kTTTttttttttttttTTTk',
  'kLTTTTTTTTTTTTTTTTLk',
  'kkkkkkkkkkkkkkkkkkkk',
]

function drawGrid(scene: Phaser.Scene, key: string, grid: readonly string[], scale = 1, palette: Record<string, number> = PALETTE): void {
  if (scene.textures.exists(key)) return
  const height = grid.length
  const width = grid[0]!.length
  const g = scene.make.graphics({ x: 0, y: 0 }, false)
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]!]
      if (color === undefined) continue
      g.fillStyle(color, 1)
      g.fillRect(x * scale, y * scale, scale, scale)
    }
  })
  g.generateTexture(key, width * scale, height * scale)
  g.destroy()
}

function drawRect(scene: Phaser.Scene, key: string, w: number, h: number, color: number): void {
  if (scene.textures.exists(key)) return
  const g = scene.make.graphics({ x: 0, y: 0 }, false)
  g.fillStyle(color, 1)
  g.fillRect(0, 0, w, h)
  g.generateTexture(key, w, h)
  g.destroy()
}

/** Texture keys for a character's two woodcutter frames. */
export function playerTextures(id: string): { idle: string; chop: string } {
  return { idle: `wc-player-idle-${id}`, chop: `wc-player-chop-${id}` }
}

export function characterPalette(c: CharacterDef): Record<string, number> {
  const k = c.colors
  return { ...PALETTE, g: k.hat, G: k.hatShade, r: k.shirt, R: k.shirtShade, h: k.hair, s: k.skin, b: k.trousers }
}

export const TEXTURES = {
  grave: 'wc-grave',
  trunkA: 'wc-trunk-a',
  trunkB: 'wc-trunk-b',
  branch: 'wc-branch',
  stump: 'wc-stump',
  chip: 'wc-chip',
  leaf: 'wc-leaf',
  spark: 'wc-spark',
} as const

/** Trunk sprites are drawn at 2x so a segment is 28x30 game pixels. */
export const TRUNK_SCALE = 2

export function createWoodcutterTextures(scene: Phaser.Scene): void {
  for (const c of CHARACTERS) {
    const keys = playerTextures(c.id)
    const palette = characterPalette(c)
    drawGrid(scene, keys.idle, PLAYER_IDLE, 1, palette)
    drawGrid(scene, keys.chop, PLAYER_CHOP, 1, palette)
  }
  drawGrid(scene, TEXTURES.grave, GRAVE)
  drawGrid(scene, TEXTURES.trunkA, TRUNK_A, TRUNK_SCALE)
  drawGrid(scene, TEXTURES.trunkB, TRUNK_B, TRUNK_SCALE)
  drawGrid(scene, TEXTURES.branch, BRANCH, TRUNK_SCALE)
  drawGrid(scene, TEXTURES.stump, STUMP, TRUNK_SCALE)
  drawRect(scene, TEXTURES.chip, 2, 2, PALETTE.y!)
  drawRect(scene, TEXTURES.leaf, 2, 2, PALETTE.l!)
  drawRect(scene, TEXTURES.spark, 2, 2, PALETTE.g!)
}
