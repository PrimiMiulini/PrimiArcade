/**
 * Woodcutter's online layer: score submission and cloud save. Everything here is optional. When the player is a guest, the
 * build is offline, or the server is down, these calls report why and the
 * game carries on with local saves only.
 */
import { reactive } from 'vue'
import { apiRequest, type ApiFailure } from '@/app/services/api'
import { createScoreboard, type SubmitStatus } from '@/app/services/scoreboard'
import { writeJson } from '@/app/services/storage'
import { parseProgress, progress, PROGRESS_KEY } from './progress'
import { loadRecords, parseRecords, RECORDS_KEY, type RunSummary, type WoodcutterRecords } from './records'
import type { WoodcutterProgress } from './progress'

// ---- Scores ----------------------------------------------------------------

const scores = createScoreboard('woodcutter')

/** Asks for a ticket for the next run. Safe to call often; a no-op for guests. */
export const prepareOnlineRun = scores.prepare

/** Sends a finished run. Consumes the current ticket; call prepareOnlineRun() for the next run. */
export function submitRun(summary: RunSummary, characterId: string): Promise<SubmitStatus> {
  return scores.submit({
    score: summary.score,
    chops: summary.chops,
    maxCombo: summary.maxCombo,
    stage: summary.stage,
    durationMs: summary.durationMs,
    characterId,
    endReason: summary.endReason,
  })
}

// ---- Cloud save ----------------------------------------------------------

export interface CloudSaveInfo {
  revision: number
  updatedAt: string | null
  progress: WoodcutterProgress | null
  records: WoodcutterRecords | null
}

/** Last cloud revision this device saw, so uploads can't overwrite another device's save unseen. */
export const cloud = reactive<{ revision: number | null; updatedAt: string | null }>({ revision: null, updatedAt: null })

export async function fetchCloudSave(): Promise<{ ok: true; save: CloudSaveInfo } | ApiFailure> {
  const res = await apiRequest<{ save: { progress: unknown; records: unknown } | null; revision: number; updatedAt: string | null }>('GET', '/profile/save')
  if (!res.ok) return res
  cloud.revision = res.data.revision
  cloud.updatedAt = res.data.updatedAt
  const s = res.data.save
  return {
    ok: true,
    save: {
      revision: res.data.revision,
      updatedAt: res.data.updatedAt,
      // The game re-validates everything it gets back, same as local saves.
      progress: s ? parseProgress(s.progress) : null,
      records: s ? parseRecords(s.records) : null,
    },
  }
}

/** Uploads this device's progress and records over the cloud save. */
export async function uploadCloudSave(): Promise<{ ok: true } | ApiFailure> {
  if (cloud.revision === null) {
    const latest = await fetchCloudSave()
    if (!latest.ok) return latest
  }
  const res = await apiRequest<{ revision: number; updatedAt: string }>('PUT', '/profile/save', {
    baseRevision: cloud.revision ?? 0,
    progress: JSON.parse(JSON.stringify(progress)),
    records: loadRecords(),
  })
  if (!res.ok) {
    if (res.code === 'save_conflict') cloud.revision = null
    return res
  }
  cloud.revision = res.data.revision
  cloud.updatedAt = res.data.updatedAt
  return { ok: true }
}

/** Replaces this device's progress and records with the cloud save. */
export function applyCloudSave(save: CloudSaveInfo): boolean {
  if (!save.progress || !save.records) return false
  Object.assign(progress, save.progress)
  writeJson(PROGRESS_KEY, JSON.parse(JSON.stringify(save.progress)))
  writeJson(RECORDS_KEY, save.records)
  return true
}
