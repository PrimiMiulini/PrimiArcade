/**
 * Woodcutter's online layer: run tickets, score submission, leaderboard and
 * cloud save. Everything here is optional. When the player is a guest, the
 * build is offline, or the server is down, these calls report why and the
 * game carries on with local saves only.
 */
import { reactive } from 'vue'
import { apiEnabled, apiRequest, type ApiFailure } from '@/app/services/api'
import { isSignedIn } from '@/app/services/account'
import { writeJson } from '@/app/services/storage'
import { parseProgress, progress, PROGRESS_KEY } from './progress'
import { loadRecords, parseRecords, RECORDS_KEY, type RunSummary, type WoodcutterRecords } from './records'
import type { WoodcutterProgress } from './progress'

// ---- Run tickets and score submission ------------------------------------

/** The server must hand out a ticket before a run for its score to count. */
let ticket: Promise<string | null> | null = null

/** Asks for a ticket for the next run. Safe to call often; a no-op for guests. */
export function prepareOnlineRun(): void {
  if (!apiEnabled() || !isSignedIn()) {
    ticket = null
    return
  }
  ticket = apiRequest<{ runId: string }>('POST', '/games/woodcutter/runs').then((r) => (r.ok ? r.data.runId : null))
}

export type SubmitStatus =
  | { kind: 'off' } // offline build: say nothing
  | { kind: 'guest' }
  | { kind: 'pending' }
  | { kind: 'saved'; rank: number; personalBest: number; newBest: boolean }
  | { kind: 'rejected'; message: string }
  | { kind: 'failed'; message: string }

interface SubmitResponse {
  accepted: boolean
  rank: number
  personalBest: number
  newBest: boolean
}

/** Sends a finished run. Consumes the current ticket; call prepareOnlineRun() for the next run. */
export async function submitRun(summary: RunSummary, characterId: string): Promise<SubmitStatus> {
  if (!apiEnabled()) return { kind: 'off' }
  if (!isSignedIn()) return { kind: 'guest' }
  const pending = ticket
  ticket = null
  const runId = pending ? await pending : null
  if (!runId) return { kind: 'failed', message: "Couldn't reach the server before this run, so its score stays on this device only." }
  const res = await apiRequest<SubmitResponse>('POST', '/scores', {
    runId,
    score: summary.score,
    chops: summary.chops,
    maxCombo: summary.maxCombo,
    stage: summary.stage,
    durationMs: summary.durationMs,
    characterId,
    endReason: summary.endReason,
  })
  if (res.ok) return { kind: 'saved', rank: res.data.rank, personalBest: res.data.personalBest, newBest: res.data.newBest }
  if (res.code === 'implausible_score' || res.code === 'invalid') return { kind: 'rejected', message: res.message }
  return { kind: 'failed', message: describeFailure(res) }
}

export function describeFailure(f: ApiFailure): string {
  switch (f.code) {
    case 'offline':
      return "Couldn't reach the server. Your progress is still saved on this device."
    case 'unauthorized':
      return 'Your sign-in expired. Sign in again from Profile.'
    case 'rate_limited':
      return 'Too many requests. Try again in a minute.'
    default:
      return f.message
  }
}

// ---- Leaderboard ---------------------------------------------------------

export interface LeaderboardEntry {
  rank: number
  displayName: string
  username: string
  score: number
  chops: number | null
  stage: number | null
  characterId: string | null
  achievedAt: string | null
}

export interface Leaderboard {
  entries: LeaderboardEntry[]
  me: { rank: number; score: number } | null
}

export function fetchLeaderboard(limit = 20) {
  return apiRequest<Leaderboard>('GET', `/leaderboards/woodcutter?limit=${limit}`)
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
