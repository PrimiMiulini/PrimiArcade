import type { RunStats } from './run'

/**
 * One change to a run stat. Characters' passives, Relics and Blessings are
 * all lists of these, so the game reads a single RunStats object instead of
 * checking which items the player has.
 */
export interface StatModifier {
  stat: keyof RunStats
  /** Added first. */
  add?: number
  /** Then multiplied. */
  mul?: number
}

/** Lower and upper limits keep stacked bonuses from breaking the game. */
const LIMITS: Record<keyof RunStats, [number, number]> = {
  startTime: [5, 60],
  maxTime: [10, 60],
  timeBonusPerChop: [0.05, 1.5],
  stageClearBonus: [0, 15],
  comboWindowMs: [250, 2000],
  drainMultiplier: [0.3, 3],
  scoreMultiplier: [0.5, 10],
  shields: [0, 5],
  cooldownMultiplier: [0.3, 2],
  ultimateChargeRate: [0.25, 4],
  goldMultiplier: [0.5, 5],
}

export function applyModifiers(base: RunStats, mods: readonly StatModifier[]): RunStats {
  const stats = { ...base }
  // All additions first, then all multipliers, so the order items were picked in doesn't matter.
  for (const m of mods) if (m.add) stats[m.stat] += m.add
  for (const m of mods) if (m.mul !== undefined) stats[m.stat] *= m.mul
  for (const key of Object.keys(LIMITS) as (keyof RunStats)[]) {
    const [min, max] = LIMITS[key]
    stats[key] = Math.min(max, Math.max(min, stats[key]))
  }
  stats.shields = Math.floor(stats.shields)
  stats.startTime = Math.min(stats.startTime, stats.maxTime)
  return stats
}
