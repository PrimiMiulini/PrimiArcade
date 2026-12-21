import { getCharacter, type CharacterDef } from './config/characters'
import { getRelic, type RelicDef } from './config/relics'
import { applyModifiers, type StatModifier } from './core/modifiers'
import { baseStats, type RunSkills, type RunStats } from './core/run'
import { activeCharacterId, activeRelicIds } from './progress'

/** Everything a new run is built from: who plays, their stats and skills. */
export interface RunSetup {
  character: CharacterDef
  stats: RunStats
  skills: RunSkills
  relics: RelicDef[]
  /** All permanent modifiers in play, for the Game Over summary and Codex. */
  modifiers: StatModifier[]
}

/**
 * Builds a run from the chosen character and equipped Relics. The host calls
 * this once per run, so loadout changes made during a run wait for the next.
 */
export function buildRunSetup(
  character: CharacterDef = getCharacter(activeCharacterId()),
  relicIds: readonly string[] = activeRelicIds(),
): RunSetup {
  const relics = relicIds.map(getRelic).filter((r): r is RelicDef => r !== undefined)
  const modifiers = [...character.passive.modifiers, ...relics.flatMap((r) => r.modifiers)]
  return {
    character,
    relics,
    stats: applyModifiers(baseStats(), modifiers),
    skills: { active: character.active, ultimate: character.ultimate },
    modifiers,
  }
}
