/**
 * Gold and Soul rewards. Gold is the common currency (kept for future
 * cosmetics); Soul is rare and buys characters and Relics. No real money,
 * no energy or waiting. Numbers are first-pass balance.
 */

/** Gold per successful chop, before the run's goldMultiplier. */
export const GOLD_PER_CHOP = 1

export interface ScoreMilestone {
  score: number
  gold: number
  soul: number
}

/** Paid at most once per run each, when the run's score reaches them. */
export const SCORE_MILESTONES: readonly ScoreMilestone[] = [
  { score: 50, gold: 10, soul: 0 },
  { score: 100, gold: 25, soul: 0 },
  { score: 250, gold: 50, soul: 1 },
  { score: 500, gold: 100, soul: 2 },
  { score: 1000, gold: 200, soul: 3 },
  { score: 2000, gold: 300, soul: 5 },
  { score: 4000, gold: 500, soul: 8 },
]

/** Character mastery: total chops played with a character to reach each level. */
export const MASTERY_LEVELS: readonly number[] = [100, 300, 700, 1500, 3000]
/** Soul paid each time a character reaches a new mastery level. */
export const MASTERY_SOUL_PER_LEVEL = 3
