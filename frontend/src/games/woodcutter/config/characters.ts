import type { SkillEffect } from '../core/effects'
import type { StatModifier } from '../core/modifiers'

/**
 * Playable characters. Prices are in Soul (Phase 6 shop). All skill numbers
 * are first-pass balance values for playtesting.
 */

export type CharacterId = 'axel' | 'luna' | 'bron' | 'nyx' | 'r01' | 'vex'

export interface CharacterDef {
  id: CharacterId
  name: string
  role: string
  priceSoul: number
  /** Palette overrides for the woodcutter sprite (see art/sprites.ts). */
  colors: { hat: number; hatShade: number; shirt: number; shirtShade: number; hair: number; skin: number; trousers: number }
  passive: { name: string; description: string; modifiers: StatModifier[] }
  active: { name: string; cooldownMs: number; effects: SkillEffect[] }
  ultimate: { name: string; chargeChops: number; effects: SkillEffect[] }
}

export const CHARACTERS: readonly CharacterDef[] = [
  {
    id: 'axel',
    name: 'Axel',
    role: 'Balanced',
    priceSoul: 0,
    colors: { hat: 0xe8be54, hatShade: 0xb48a2c, shirt: 0xc23a48, shirtShade: 0x8e2333, hair: 0x6b3b23, skin: 0xf2c08f, trousers: 0x2b3f6b },
    passive: { name: 'Steady Hands', description: '+0.05s time per chop', modifiers: [{ stat: 'timeBonusPerChop', add: 0.05 }] },
    active: { name: 'Second Wind', cooldownMs: 20_000, effects: [{ kind: 'addTime', seconds: 5 }] },
    ultimate: {
      name: 'Timber!',
      chargeChops: 60,
      effects: [
        { kind: 'clearBranches', count: 6 },
        { kind: 'addTime', seconds: 5 },
      ],
    },
  },
  {
    id: 'luna',
    name: 'Luna',
    role: 'Speed / Combo',
    priceSoul: 30,
    colors: { hat: 0x6ee7c8, hatShade: 0x3fb596, shirt: 0x3b6fd1, shirtShade: 0x27498f, hair: 0xd8d4f0, skin: 0xf6d2b4, trousers: 0x1f2a4a },
    passive: { name: 'Quick Rhythm', description: 'Combo window +250ms', modifiers: [{ stat: 'comboWindowMs', add: 250 }] },
    active: { name: 'Flow State', cooldownMs: 18_000, effects: [{ kind: 'comboLock', ms: 6000 }] },
    ultimate: {
      name: 'Moonlit Dance',
      chargeChops: 50,
      effects: [
        { kind: 'scoreMul', value: 2, ms: 8000 },
        { kind: 'comboLock', ms: 8000 },
      ],
    },
  },
  {
    id: 'bron',
    name: 'Bron',
    role: 'Power',
    priceSoul: 40,
    colors: { hat: 0x8a5a33, hatShade: 0x5e3a22, shirt: 0x2f8a5a, shirtShade: 0x1b5745, hair: 0xc2552a, skin: 0xe0a77a, trousers: 0x3a2a1e },
    passive: { name: 'Heavy Swing', description: 'Score x1.25', modifiers: [{ stat: 'scoreMultiplier', mul: 1.25 }] },
    active: { name: 'Splitting Blow', cooldownMs: 22_000, effects: [{ kind: 'clearBranches', count: 3 }] },
    ultimate: {
      name: 'Earthshaker',
      chargeChops: 70,
      effects: [
        { kind: 'clearBranches', count: 99 },
        { kind: 'scoreMul', value: 2, ms: 6000 },
      ],
    },
  },
  {
    id: 'nyx',
    name: 'Nyx',
    role: 'Time Control',
    priceSoul: 55,
    colors: { hat: 0x9b6bff, hatShade: 0x6b45c4, shirt: 0x2a1d4f, shirtShade: 0x1a1236, hair: 0x1a1236, skin: 0xd9c2e8, trousers: 0x14112a },
    passive: { name: 'Slow Hours', description: 'Timer drains 10% slower', modifiers: [{ stat: 'drainMultiplier', mul: 0.9 }] },
    active: { name: 'Stop the Clock', cooldownMs: 24_000, effects: [{ kind: 'freezeTimer', ms: 4000 }] },
    ultimate: {
      name: 'Eclipse',
      chargeChops: 70,
      effects: [
        { kind: 'freezeTimer', ms: 8000 },
        { kind: 'addTime', seconds: 8 },
      ],
    },
  },
  {
    id: 'r01',
    name: 'R-01',
    role: 'Defense',
    priceSoul: 65,
    colors: { hat: 0x6f7d96, hatShade: 0x4a566b, shirt: 0xa5b4cc, shirtShade: 0x6f7d96, hair: 0x6ee7c8, skin: 0xc9d3e3, trousers: 0x4a566b },
    passive: { name: 'Plated', description: 'Start with 1 shield', modifiers: [{ stat: 'shields', add: 1 }] },
    active: { name: 'Barrier', cooldownMs: 35_000, effects: [{ kind: 'addShields', count: 1, max: 3 }] },
    ultimate: {
      name: 'Fortress Protocol',
      chargeChops: 80,
      effects: [
        { kind: 'addShields', count: 2, max: 3 },
        { kind: 'drainMul', value: 0.7, ms: 10_000 },
      ],
    },
  },
  {
    id: 'vex',
    name: 'Vex',
    role: 'High Risk / Reward',
    priceSoul: 90,
    colors: { hat: 0xe0475b, hatShade: 0xa8303f, shirt: 0x1a1a24, shirtShade: 0x0b0f1c, hair: 0xf9fafb, skin: 0xe8c7b0, trousers: 0x2a0f22 },
    passive: {
      name: 'Blood Pact',
      description: 'Score x1.5, but -0.1s time per chop',
      modifiers: [
        { stat: 'scoreMultiplier', mul: 1.5 },
        { stat: 'timeBonusPerChop', add: -0.1 },
      ],
    },
    active: {
      name: 'Overdrive',
      cooldownMs: 20_000,
      effects: [
        { kind: 'scoreMul', value: 3, ms: 5000 },
        { kind: 'drainMul', value: 1.6, ms: 5000 },
      ],
    },
    ultimate: {
      name: 'Abyssal Gamble',
      chargeChops: 60,
      effects: [
        { kind: 'scoreMul', value: 4, ms: 6000 },
        { kind: 'drainMul', value: 2, ms: 6000 },
      ],
    },
  },
]

export const DEFAULT_CHARACTER: CharacterId = 'axel'

export function getCharacter(id: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0]!
}

export function isCharacterId(id: unknown): id is CharacterId {
  return typeof id === 'string' && CHARACTERS.some((c) => c.id === id)
}
