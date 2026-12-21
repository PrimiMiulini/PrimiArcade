/**
 * What a skill (or later a Blessing trigger) does when used. Instant
 * effects happen once; timed effects become buffs that run on play time.
 */
export type SkillEffect =
  | { kind: 'addTime'; seconds: number }
  | { kind: 'clearBranches'; count: number }
  | { kind: 'addShields'; count: number; max: number }
  | { kind: 'freezeTimer'; ms: number }
  | { kind: 'drainMul'; value: number; ms: number }
  | { kind: 'scoreMul'; value: number; ms: number }
  | { kind: 'comboLock'; ms: number }

export type BuffKind = 'freezeTimer' | 'drainMul' | 'scoreMul' | 'comboLock'

export interface Buff {
  kind: BuffKind
  /** Multiplier for drainMul/scoreMul; unused otherwise. */
  value: number
  remainingMs: number
  /** Which skill made it, for the HUD. */
  source: string
}

/** Human-readable line for an effect, used in skill descriptions and the Codex. */
export function describeEffect(e: SkillEffect): string {
  const sec = (ms: number) => `${+(ms / 1000).toFixed(1)}s`
  switch (e.kind) {
    case 'addTime':
      return `+${e.seconds}s time`
    case 'clearBranches':
      return e.count >= 99 ? 'clear every branch' : `clear the next ${e.count} branches`
    case 'addShields':
      return `+${e.count} shield${e.count > 1 ? 's' : ''} (max ${e.max})`
    case 'freezeTimer':
      return `freeze the timer for ${sec(e.ms)}`
    case 'drainMul':
      return e.value < 1
        ? `timer ${Math.round((1 - e.value) * 100)}% slower for ${sec(e.ms)}`
        : `timer ${Math.round((e.value - 1) * 100)}% faster for ${sec(e.ms)}`
    case 'scoreMul':
      return `score x${e.value} for ${sec(e.ms)}`
    case 'comboLock':
      return `combo can't break for ${sec(e.ms)}`
  }
}
