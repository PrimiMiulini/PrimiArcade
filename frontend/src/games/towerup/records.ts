import { clampNumber, isRecord, readJson, writeJson } from '@/app/services/storage'

/** Tower Up's local statistics, saved after every run. */
export interface TowerRunSummary {
  floors: number
  perfects: number
  maxCombo: number
  durationMs: number
  /** ISO timestamp. */
  playedAt: string
}

export interface TowerRecords {
  bestFloors: number
  bestCombo: number
  totalRuns: number
  totalFloors: number
  totalPlaytimeMs: number
  /** Newest first, at most RECENT_RUNS_LIMIT entries. */
  recentRuns: TowerRunSummary[]
  /** Highest first, at most TOP_RUNS_LIMIT entries. */
  topRuns: TowerRunSummary[]
}

export const TOWER_RECORDS_KEY = 'towerup:records'
export const RECENT_RUNS_LIMIT = 20
export const TOP_RUNS_LIMIT = 10
const MAX_COUNT = 1_000_000_000

export function emptyTowerRecords(): TowerRecords {
  return { bestFloors: 0, bestCombo: 0, totalRuns: 0, totalFloors: 0, totalPlaytimeMs: 0, recentRuns: [], topRuns: [] }
}

const int = (v: unknown) => Math.floor(clampNumber(v, 0, MAX_COUNT, 0))

function parseRun(raw: unknown): TowerRunSummary | null {
  if (!isRecord(raw) || typeof raw.playedAt !== 'string' || Number.isNaN(Date.parse(raw.playedAt))) return null
  return { floors: int(raw.floors), perfects: int(raw.perfects), maxCombo: int(raw.maxCombo), durationMs: int(raw.durationMs), playedAt: raw.playedAt }
}

const parseRuns = (raw: unknown) => (Array.isArray(raw) ? raw.map(parseRun).filter((r): r is TowerRunSummary => r !== null) : [])
/** Best height first; on a tie the older run keeps its place. */
const highest = (runs: TowerRunSummary[]) =>
  [...runs].sort((a, b) => b.floors - a.floors || Date.parse(a.playedAt) - Date.parse(b.playedAt)).slice(0, TOP_RUNS_LIMIT)

export function parseTowerRecords(raw: unknown): TowerRecords {
  if (!isRecord(raw)) return emptyTowerRecords()
  const recent = parseRuns(raw.recentRuns)
  return {
    bestFloors: int(raw.bestFloors),
    bestCombo: int(raw.bestCombo),
    totalRuns: int(raw.totalRuns),
    totalFloors: int(raw.totalFloors),
    totalPlaytimeMs: Math.floor(clampNumber(raw.totalPlaytimeMs, 0, Number.MAX_SAFE_INTEGER, 0)),
    recentRuns: recent.slice(0, RECENT_RUNS_LIMIT),
    // Saves from before there was a top list build it from the recent runs.
    topRuns: highest(Array.isArray(raw.topRuns) ? parseRuns(raw.topRuns) : recent),
  }
}

export function loadTowerRecords(): TowerRecords {
  return parseTowerRecords(readJson(TOWER_RECORDS_KEY))
}

/** Saves a finished run. Returns the previous best and whether this run beat it. */
export function recordTowerRun(run: TowerRunSummary): { previousBest: number; newBest: boolean } {
  const before = loadTowerRecords()
  writeJson(TOWER_RECORDS_KEY, {
    bestFloors: Math.max(before.bestFloors, run.floors),
    bestCombo: Math.max(before.bestCombo, run.maxCombo),
    totalRuns: before.totalRuns + 1,
    totalFloors: before.totalFloors + run.floors,
    totalPlaytimeMs: before.totalPlaytimeMs + run.durationMs,
    recentRuns: [run, ...before.recentRuns].slice(0, RECENT_RUNS_LIMIT),
    topRuns: highest([...before.topRuns, run]),
  } satisfies TowerRecords)
  return { previousBest: before.bestFloors, newBest: run.floors > before.bestFloors }
}

/** Clears Tower Up records. Callers must confirm with the player first. */
export function resetTowerRecords(): void {
  writeJson(TOWER_RECORDS_KEY, emptyTowerRecords())
}
