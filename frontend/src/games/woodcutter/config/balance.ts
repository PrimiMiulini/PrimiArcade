/**
 * Woodcutter balance values. Every tunable gameplay number lives here so
 * playtesting changes never mean hunting through scene or rule code.
 */

export interface StageConfig {
  /** Chop count at which this stage begins. */
  fromChops: number
  name: string
  /** Timer drain multiplier (1 = real time). */
  drain: number
  /** Chance that a segment gets a branch, 0..1. */
  branchChance: number
  /** Most empty segments allowed in a row before a branch is forced. */
  maxEmptyRun: number
  /** Background tint used by the scene. */
  sky: number
}

export const STAGES: readonly StageConfig[] = [
  { fromChops: 0, name: 'Mossy Edge', drain: 1.0, branchChance: 0.4, maxEmptyRun: 3, sky: 0x10172b },
  { fromChops: 21, name: 'Whispering Pines', drain: 1.3, branchChance: 0.5, maxEmptyRun: 3, sky: 0x13203a },
  { fromChops: 51, name: 'Hollow Grove', drain: 1.7, branchChance: 0.6, maxEmptyRun: 2, sky: 0x1a1838 },
  { fromChops: 101, name: 'Ember Thicket', drain: 2.2, branchChance: 0.68, maxEmptyRun: 2, sky: 0x24152b },
  { fromChops: 201, name: 'Heart of the Woods', drain: 2.8, branchChance: 0.75, maxEmptyRun: 1, sky: 0x2a0f22 },
]

/** After the last stage, a new "Deep Woods" stage starts every this many chops. */
export const ENDLESS_STAGE_EVERY = 100
/** Drain added for each endless stage beyond the last configured one. */
export const ENDLESS_DRAIN_STEP = 0.25
/** Drain never goes above this, so the game stays humanly possible. */
export const MAX_DRAIN = 4.5

export const BALANCE = {
  /** Seconds on the clock at the start of a run, and the clock's maximum. */
  startTime: 30,
  maxTime: 30,
  /** Seconds added for each successful chop. */
  timeBonusPerChop: 0.35,
  /** Seconds added when a new stage begins. */
  stageClearBonus: 2,
  /** A chop within this many ms of the previous one keeps the combo going. */
  comboWindowMs: 650,
  /** Every N combo adds +1 score per chop, up to the cap. */
  comboStep: 10,
  comboBonusCap: 5,
  /** Segments kept in the tree, bottom first. The scene shows them all. */
  visibleSegments: 9,
  /** Segments at the bottom that never get a branch when a run starts. */
  safeStartSegments: 3,
  /** Chops needed for a Blessing offer (used from Phase 4). */
  blessingEvery: 25,
} as const

export type Balance = typeof BALANCE
