import { clampNumber, isRecord, readJson, writeJson } from '@/app/services/storage'

/** Woodcutter's local statistics, saved after every run. */
export interface RunSummary {
  score: number
  chops: number
  maxCombo: number
  stage: number
  durationMs: number
  endReason: 'branch' | 'timeout'
  /** Who played the run (missing in runs saved before characters existed). */
  characterId?: string
  /** ISO timestamp. */
  playedAt: string
}

export interface WoodcutterRecords {
  personalBest: number
  totalRuns: number
  totalChops: number
  totalPlaytimeMs: number
  /** Newest first, at most RECENT_RUNS_LIMIT entries. */
  recentRuns: RunSummary[]
}

export const RECORDS_KEY = 'woodcutter:records'
export const RECENT_RUNS_LIMIT = 20
const MAX_COUNT = 1_000_000_000

export function emptyRecords(): WoodcutterRecords {
  return { personalBest: 0, totalRuns: 0, totalChops: 0, totalPlaytimeMs: 0, recentRuns: [] }
}

const int = (v: unknown) => Math.floor(clampNumber(v, 0, MAX_COUNT, 0))

function parseRun(raw: unknown): RunSummary | null {
  if (!isRecord(raw)) return null
  if (raw.endReason !== 'branch' && raw.endReason !== 'timeout') return null
  if (typeof raw.playedAt !== 'string' || Number.isNaN(Date.parse(raw.playedAt))) return null
  return {
    score: int(raw.score),
    chops: int(raw.chops),
    maxCombo: int(raw.maxCombo),
    stage: Math.max(1, int(raw.stage)),
    durationMs: int(raw.durationMs),
    endReason: raw.endReason,
    ...(typeof raw.characterId === 'string' && raw.characterId.length <= 32 ? { characterId: raw.characterId } : {}),
    playedAt: raw.playedAt,
  }
}

export function parseRecords(raw: unknown): WoodcutterRecords {
  if (!isRecord(raw)) return emptyRecords()
  const runs = Array.isArray(raw.recentRuns) ? raw.recentRuns.map(parseRun).filter((r): r is RunSummary => r !== null) : []
  return {
    personalBest: int(raw.personalBest),
    totalRuns: int(raw.totalRuns),
    totalChops: int(raw.totalChops),
    totalPlaytimeMs: Math.floor(clampNumber(raw.totalPlaytimeMs, 0, Number.MAX_SAFE_INTEGER, 0)),
    recentRuns: runs.slice(0, RECENT_RUNS_LIMIT),
  }
}

export function loadRecords(): WoodcutterRecords {
  return parseRecords(readJson(RECORDS_KEY))
}

/** Pure update: returns the new records and whether the run set a new personal best. */
export function applyRun(records: WoodcutterRecords, run: RunSummary): { records: WoodcutterRecords; newBest: boolean } {
  const newBest = run.score > records.personalBest
  return {
    newBest,
    records: {
      personalBest: newBest ? run.score : records.personalBest,
      totalRuns: records.totalRuns + 1,
      totalChops: records.totalChops + run.chops,
      totalPlaytimeMs: records.totalPlaytimeMs + run.durationMs,
      recentRuns: [run, ...records.recentRuns].slice(0, RECENT_RUNS_LIMIT),
    },
  }
}

/** Saves a finished run. Returns the previous best and whether this run beat it. */
export function recordRun(run: RunSummary): { previousBest: number; newBest: boolean; records: WoodcutterRecords } {
  const before = loadRecords()
  const { records, newBest } = applyRun(before, run)
  writeJson(RECORDS_KEY, records)
  return { previousBest: before.personalBest, newBest, records }
}

/** Clears Woodcutter records. Callers must confirm with the player first. */
export function resetRecords(): void {
  writeJson(RECORDS_KEY, emptyRecords())
}
