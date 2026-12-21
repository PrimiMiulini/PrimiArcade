import type { StatModifier } from '../core/modifiers'

/**
 * Relics: permanent items. A player equips up to RELIC_SLOTS before a run;
 * the loadout can't change while a run is going. Relics come from the
 * Relic Shop (Soul) or from achievements. Numbers are first-pass balance.
 */

export const RELIC_SLOTS = 3

export type RelicSource = { kind: 'shop'; priceSoul: number } | { kind: 'achievement'; achievementId: string; hint: string }

export interface RelicDef {
  id: string
  name: string
  description: string
  source: RelicSource
  modifiers: StatModifier[]
}

export const RELICS: readonly RelicDef[] = [
  {
    id: 'amber-hourglass',
    name: 'Amber Hourglass',
    description: 'Start with +3s, max time +3s',
    source: { kind: 'shop', priceSoul: 20 },
    modifiers: [
      { stat: 'maxTime', add: 3 },
      { stat: 'startTime', add: 3 },
    ],
  },
  { id: 'whispering-feather', name: 'Whispering Feather', description: 'Combo window +150ms', source: { kind: 'shop', priceSoul: 20 }, modifiers: [{ stat: 'comboWindowMs', add: 150 }] },
  { id: 'ember-rune', name: 'Ember Rune', description: 'Active skill cooldown -15%', source: { kind: 'shop', priceSoul: 25 }, modifiers: [{ stat: 'cooldownMultiplier', mul: 0.85 }] },
  { id: 'spirit-lantern', name: 'Spirit Lantern', description: 'Ultimate charges 20% faster', source: { kind: 'shop', priceSoul: 25 }, modifiers: [{ stat: 'ultimateChargeRate', add: 0.2 }] },
  { id: 'moonstone-ring', name: 'Moonstone Ring', description: 'Timer drains 8% slower', source: { kind: 'shop', priceSoul: 30 }, modifiers: [{ stat: 'drainMultiplier', mul: 0.92 }] },
  { id: 'lucky-acorn', name: 'Lucky Acorn', description: 'Score x1.15', source: { kind: 'shop', priceSoul: 30 }, modifiers: [{ stat: 'scoreMultiplier', mul: 1.15 }] },
  { id: 'gilded-hatchet', name: 'Gilded Hatchet', description: 'Gold earned +25%', source: { kind: 'shop', priceSoul: 30 }, modifiers: [{ stat: 'goldMultiplier', mul: 1.25 }] },
  { id: 'ironbark-charm', name: 'Ironbark Charm', description: 'Start each run with 1 shield', source: { kind: 'shop', priceSoul: 35 }, modifiers: [{ stat: 'shields', add: 1 }] },
  {
    id: 'woodland-crest',
    name: 'Woodland Crest',
    description: '+0.05s time per chop',
    source: { kind: 'achievement', achievementId: 'chops-100', hint: 'Chop 100 times in one run' },
    modifiers: [{ stat: 'timeBonusPerChop', add: 0.05 }],
  },
  {
    id: 'elders-compass',
    name: "Elder's Compass",
    description: '+2s when a new stage begins',
    source: { kind: 'achievement', achievementId: 'stage-4', hint: 'Reach Stage 4' },
    modifiers: [{ stat: 'stageClearBonus', add: 2 }],
  },
  {
    id: 'rhythm-stone',
    name: 'Rhythm Stone',
    description: 'Combo window +200ms',
    source: { kind: 'achievement', achievementId: 'combo-50', hint: 'Reach a x50 combo' },
    modifiers: [{ stat: 'comboWindowMs', add: 200 }],
  },
  {
    id: 'crown-shard',
    name: 'Crown Shard',
    description: 'Score x1.25',
    source: { kind: 'achievement', achievementId: 'score-500', hint: 'Score 500 in one run' },
    modifiers: [{ stat: 'scoreMultiplier', mul: 1.25 }],
  },
]

export function getRelic(id: string): RelicDef | undefined {
  return RELICS.find((r) => r.id === id)
}

export function isRelicId(id: unknown): id is string {
  return typeof id === 'string' && RELICS.some((r) => r.id === id)
}
