/**
 * Achievements. Each checks the finished run and the player's lifetime
 * totals, unlocks once, and pays its reward once. Relic rewards here are the
 * only way to get achievement Relics.
 */

export interface AchievementContext {
  score: number
  chops: number
  maxCombo: number
  stage: number
  relicsEquipped: number
  tookLegendary: boolean
  /** Lifetime totals after this run is counted. */
  totalRuns: number
  totalChops: number
  charactersOwned: number
}

export type AchievementReward = { soul?: number; gold?: number; relicId?: string }

export interface AchievementDef {
  id: string
  name: string
  description: string
  reward: AchievementReward
  check(ctx: AchievementContext): boolean
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first-run', name: 'First Steps', description: 'Finish your first run', reward: { soul: 5 }, check: (c) => c.totalRuns >= 1 },
  { id: 'chops-100', name: 'Centurion', description: 'Chop 100 times in one run', reward: { relicId: 'woodland-crest' }, check: (c) => c.chops >= 100 },
  { id: 'stage-4', name: 'Into the Embers', description: 'Reach Stage 4', reward: { relicId: 'elders-compass' }, check: (c) => c.stage >= 4 },
  { id: 'combo-50', name: 'Unbroken Rhythm', description: 'Reach a x50 combo', reward: { relicId: 'rhythm-stone' }, check: (c) => c.maxCombo >= 50 },
  { id: 'score-500', name: 'Woodland Legend', description: 'Score 500 in one run', reward: { relicId: 'crown-shard' }, check: (c) => c.score >= 500 },
  { id: 'score-1000', name: 'Myth of the Woods', description: 'Score 1,000 in one run', reward: { soul: 10 }, check: (c) => c.score >= 1000 },
  { id: 'stage-5', name: 'Heart of the Woods', description: 'Reach Stage 5', reward: { soul: 10 }, check: (c) => c.stage >= 5 },
  { id: 'legendary', name: 'Touched by Legend', description: 'Take a Legendary Blessing', reward: { soul: 8 }, check: (c) => c.tookLegendary },
  { id: 'full-loadout', name: 'Fully Equipped', description: 'Start a run with 3 Relics', reward: { soul: 5 }, check: (c) => c.relicsEquipped >= 3 },
  { id: 'runs-10', name: 'Regular', description: 'Play 10 runs', reward: { soul: 10 }, check: (c) => c.totalRuns >= 10 },
  { id: 'runs-50', name: 'Woodcutter for Life', description: 'Play 50 runs', reward: { soul: 25 }, check: (c) => c.totalRuns >= 50 },
  { id: 'lifetime-1000', name: 'Thousand Logs', description: 'Chop 1,000 times in total', reward: { soul: 15 }, check: (c) => c.totalChops >= 1000 },
  { id: 'collector', name: 'Company', description: 'Own 2 characters', reward: { gold: 200 }, check: (c) => c.charactersOwned >= 2 },
]

export function getAchievement(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id)
}
