import type { SkillEffect } from '../core/effects'
import type { StatModifier } from '../core/modifiers'

/**
 * Blessings: run-only power-ups offered every BALANCE.blessingEvery chops.
 * All of them are lost at Game Over. Numbers are first-pass balance.
 */

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'

/** Chance of each rarity per card, in percent. */
export const RARITY_WEIGHTS: Record<Rarity, number> = { common: 55, rare: 30, epic: 12, legendary: 3 }
export const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'legendary']

/** Cards shown per offer and free rerolls per run. */
export const BLESSING_CHOICES = 3
export const FREE_REROLLS_PER_RUN = 1

export interface BlessingDef {
  id: string
  name: string
  rarity: Rarity
  description: string
  /** How many times one run can take it. */
  maxStacks: number
  /** Stat changes, applied once per stack. */
  modifiers?: StatModifier[]
  /** Things that happen once, right when it is picked. */
  effects?: SkillEffect[]
}

export const BLESSINGS: readonly BlessingDef[] = [
  // Common
  { id: 'sapling-gift', name: "Sapling's Gift", rarity: 'common', description: '+0.05s time per chop', maxStacks: 5, modifiers: [{ stat: 'timeBonusPerChop', add: 0.05 }] },
  { id: 'mossy-boots', name: 'Mossy Boots', rarity: 'common', description: 'Combo window +100ms', maxStacks: 5, modifiers: [{ stat: 'comboWindowMs', add: 100 }] },
  { id: 'woodsman-grit', name: "Woodsman's Grit", rarity: 'common', description: 'Score x1.1', maxStacks: 5, modifiers: [{ stat: 'scoreMultiplier', mul: 1.1 }] },
  { id: 'deep-breath', name: 'Deep Breath', rarity: 'common', description: '+4s time right now', maxStacks: 10, effects: [{ kind: 'addTime', seconds: 4 }] },
  { id: 'calm-wind', name: 'Calm Wind', rarity: 'common', description: 'Timer drains 5% slower', maxStacks: 5, modifiers: [{ stat: 'drainMultiplier', mul: 0.95 }] },
  { id: 'whetstone', name: 'Whetstone', rarity: 'common', description: 'Active skill cooldown -10%', maxStacks: 4, modifiers: [{ stat: 'cooldownMultiplier', mul: 0.9 }] },
  { id: 'trail-markers', name: 'Trail Markers', rarity: 'common', description: '+1.5s when a new stage begins', maxStacks: 4, modifiers: [{ stat: 'stageClearBonus', add: 1.5 }] },
  // Rare
  { id: 'oak-ward', name: 'Oak Ward', rarity: 'rare', description: '+1 shield (max 3)', maxStacks: 3, effects: [{ kind: 'addShields', count: 1, max: 3 }] },
  { id: 'quickened-spirit', name: 'Quickened Spirit', rarity: 'rare', description: 'Ultimate charges 25% faster', maxStacks: 4, modifiers: [{ stat: 'ultimateChargeRate', add: 0.25 }] },
  { id: 'timber-rush', name: 'Timber Rush', rarity: 'rare', description: 'Score x1.25', maxStacks: 3, modifiers: [{ stat: 'scoreMultiplier', mul: 1.25 }] },
  {
    id: 'hourglass-sap',
    name: 'Hourglass Sap',
    rarity: 'rare',
    description: 'Max time +5s, and +5s now',
    maxStacks: 3,
    modifiers: [{ stat: 'maxTime', add: 5 }],
    effects: [{ kind: 'addTime', seconds: 5 }],
  },
  { id: 'clear-path', name: 'Clear Path', rarity: 'rare', description: 'Clear the next 4 branches now', maxStacks: 10, effects: [{ kind: 'clearBranches', count: 4 }] },
  { id: 'steady-pulse', name: 'Steady Pulse', rarity: 'rare', description: 'Combo window +250ms', maxStacks: 2, modifiers: [{ stat: 'comboWindowMs', add: 250 }] },
  // Epic
  { id: 'heartwood', name: 'Heartwood', rarity: 'epic', description: '+0.15s time per chop', maxStacks: 2, modifiers: [{ stat: 'timeBonusPerChop', add: 0.15 }] },
  { id: 'golden-grain', name: 'Golden Grain', rarity: 'epic', description: 'Score x1.5', maxStacks: 2, modifiers: [{ stat: 'scoreMultiplier', mul: 1.5 }] },
  { id: 'stillness', name: 'Stillness', rarity: 'epic', description: 'Timer drains 15% slower', maxStacks: 2, modifiers: [{ stat: 'drainMultiplier', mul: 0.85 }] },
  {
    id: 'twin-spirits',
    name: 'Twin Spirits',
    rarity: 'epic',
    description: 'Active cooldown -30%, Ultimate charges 30% faster',
    maxStacks: 1,
    modifiers: [
      { stat: 'cooldownMultiplier', mul: 0.7 },
      { stat: 'ultimateChargeRate', add: 0.3 },
    ],
  },
  // Legendary
  { id: 'forgotten-crown', name: 'Crown of the Forgotten King', rarity: 'legendary', description: 'Score x2', maxStacks: 1, modifiers: [{ stat: 'scoreMultiplier', mul: 2 }] },
  {
    id: 'world-tree',
    name: "World Tree's Blessing",
    rarity: 'legendary',
    description: '+2 shields (max 3), timer drains 20% slower',
    maxStacks: 1,
    modifiers: [{ stat: 'drainMultiplier', mul: 0.8 }],
    effects: [{ kind: 'addShields', count: 2, max: 3 }],
  },
  {
    id: 'eternal-bloom',
    name: 'Eternal Bloom',
    rarity: 'legendary',
    description: '+0.25s time per chop, max time +10s',
    maxStacks: 1,
    modifiers: [
      { stat: 'timeBonusPerChop', add: 0.25 },
      { stat: 'maxTime', add: 10 },
    ],
  },
]

export function getBlessing(id: string): BlessingDef | undefined {
  return BLESSINGS.find((b) => b.id === id)
}
