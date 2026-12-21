import { ENDLESS_DRAIN_STEP, ENDLESS_STAGE_EVERY, MAX_DRAIN, STAGES, type StageConfig } from '../config/balance'

export interface Stage extends StageConfig {
  /** 1-based stage number shown to the player. */
  number: number
}

/** The stage for a chop count. Past the last configured stage, "Deep Woods" stages repeat endlessly. */
export function stageForChops(chops: number): Stage {
  let index = 0
  for (let i = 0; i < STAGES.length; i++) {
    if (chops >= STAGES[i]!.fromChops) index = i
  }
  const last = STAGES[STAGES.length - 1]!
  if (index < STAGES.length - 1 || chops < last.fromChops + ENDLESS_STAGE_EVERY) {
    return { ...STAGES[index]!, number: index + 1 }
  }
  const extra = Math.floor((chops - last.fromChops) / ENDLESS_STAGE_EVERY)
  return {
    ...last,
    fromChops: last.fromChops + extra * ENDLESS_STAGE_EVERY,
    name: `Deep Woods ${extra}`,
    drain: Math.min(MAX_DRAIN, last.drain + extra * ENDLESS_DRAIN_STEP),
    number: STAGES.length + extra,
  }
}
