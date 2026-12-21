import { ACHIEVEMENTS, type AchievementContext, type AchievementReward } from '../config/achievements'
import { GOLD_PER_CHOP, MASTERY_LEVELS, MASTERY_SOUL_PER_LEVEL, SCORE_MILESTONES, type ScoreMilestone } from '../config/economy'

/** Pure economy rules. Nothing here touches storage; progress.ts applies the results. */

/** Milestones a score has reached. Each appears once, so a run can only be paid once per milestone. */
export function milestonesFor(score: number): ScoreMilestone[] {
  return SCORE_MILESTONES.filter((m) => score >= m.score)
}

/** Milestones crossed by going from one score to a higher one (for live "milestone!" toasts). */
export function milestonesCrossed(before: number, after: number): ScoreMilestone[] {
  return SCORE_MILESTONES.filter((m) => before < m.score && after >= m.score)
}

export interface RunRewards {
  goldFromChops: number
  milestones: ScoreMilestone[]
  gold: number
  soul: number
}

export function runRewards(score: number, chops: number, goldMultiplier: number): RunRewards {
  const milestones = milestonesFor(score)
  const goldFromChops = Math.floor(chops * GOLD_PER_CHOP * goldMultiplier)
  const milestoneGold = Math.floor(milestones.reduce((sum, m) => sum + m.gold, 0) * goldMultiplier)
  return {
    goldFromChops,
    milestones,
    gold: goldFromChops + milestoneGold,
    soul: milestones.reduce((sum, m) => sum + m.soul, 0),
  }
}

/** Mastery level (0..MASTERY_LEVELS.length) for a character's lifetime chops. */
export function masteryLevel(xp: number): number {
  return MASTERY_LEVELS.filter((t) => xp >= t).length
}

/** Chops needed for the next level, or null at max level. */
export function nextMasteryAt(xp: number): number | null {
  return MASTERY_LEVELS.find((t) => xp < t) ?? null
}

export function masterySoul(levelsGained: number): number {
  return Math.max(0, levelsGained) * MASTERY_SOUL_PER_LEVEL
}

/** Achievements newly met in this context (already-unlocked ones are skipped). */
export function newAchievements(unlocked: Readonly<Record<string, string>>, ctx: AchievementContext): string[] {
  return ACHIEVEMENTS.filter((a) => !unlocked[a.id] && a.check(ctx)).map((a) => a.id)
}

export function sumRewards(rewards: readonly AchievementReward[]): { soul: number; gold: number; relicIds: string[] } {
  return {
    soul: rewards.reduce((s, r) => s + (r.soul ?? 0), 0),
    gold: rewards.reduce((s, r) => s + (r.gold ?? 0), 0),
    relicIds: rewards.flatMap((r) => (r.relicId ? [r.relicId] : [])),
  }
}

export type PurchaseError = 'owned' | 'not-for-sale' | 'not-enough-soul'

/** Checks a Soul purchase. Returns the new balance or why it can't happen. */
export function checkPurchase(balance: number, price: number | null, alreadyOwned: boolean): number | PurchaseError {
  if (alreadyOwned) return 'owned'
  if (price === null || !Number.isFinite(price) || price < 0) return 'not-for-sale'
  if (balance < price) return 'not-enough-soul'
  return balance - price
}
