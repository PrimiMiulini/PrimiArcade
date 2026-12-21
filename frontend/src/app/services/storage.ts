/**
 * Safe wrappers around localStorage. Storage can be missing (private mode,
 * blocked site data) or hold corrupt JSON, so every read falls back to a
 * default and every write swallows errors instead of crashing the app.
 */
export const STORAGE_PREFIX = 'primi-arcade:'

function getStore(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

export function readJson(key: string): unknown {
  const store = getStore()
  if (!store) return undefined
  try {
    const raw = store.getItem(STORAGE_PREFIX + key)
    return raw === null ? undefined : JSON.parse(raw)
  } catch {
    return undefined
  }
}

export function writeJson(key: string, value: unknown): boolean {
  const store = getStore()
  if (!store) return false
  try {
    store.setItem(STORAGE_PREFIX + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}
