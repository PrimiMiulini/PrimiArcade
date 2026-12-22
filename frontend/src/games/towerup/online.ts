import { createScoreboard, type SubmitStatus } from '@/app/services/scoreboard'
import type { TowerRunSummary } from './records'

const scores = createScoreboard('tower-up')

/** Asks for a ticket for the next run. A no-op for guests and offline builds. */
export const prepareTowerRun = scores.prepare

export function submitTowerRun(run: TowerRunSummary, drops: number): Promise<SubmitStatus> {
  return scores.submit({ floors: run.floors, drops, maxCombo: run.maxCombo, durationMs: run.durationMs })
}
