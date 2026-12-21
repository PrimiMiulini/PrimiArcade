import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_PREFIX, readJson, writeJson } from '../storage'
import { defaultSettings, parseSettings } from '../settings'
import { parseProfile, sanitizeName } from '../profile'
import { emptyRecords, parseRecords } from '@/games/woodcutter/records'
import { formatDuration } from '../format'

beforeEach(() => localStorage.clear())

describe('storage', () => {
  it('returns undefined for missing keys', () => {
    expect(readJson('nope')).toBeUndefined()
  })
  it('returns undefined for corrupt JSON instead of throwing', () => {
    localStorage.setItem(STORAGE_PREFIX + 'bad', '{not json')
    expect(readJson('bad')).toBeUndefined()
  })
  it('round-trips values', () => {
    expect(writeJson('k', { a: 1 })).toBe(true)
    expect(readJson('k')).toEqual({ a: 1 })
  })
})

describe('parseSettings', () => {
  it('falls back to defaults for garbage', () => {
    expect(parseSettings('hello')).toEqual(defaultSettings())
    expect(parseSettings(null)).toEqual(defaultSettings())
  })
  it('clamps volumes and keeps valid fields', () => {
    const s = parseSettings({ musicVolume: 400, sfxVolume: -5, muted: true, crtEffects: 'yes' })
    expect(s.musicVolume).toBe(100)
    expect(s.sfxVolume).toBe(0)
    expect(s.muted).toBe(true)
    expect(s.crtEffects).toBe(defaultSettings().crtEffects)
  })
})

describe('profile', () => {
  it('sanitizes names', () => {
    expect(sanitizeName('   Prama   the   Great  ')).toBe('Prama the Great')
    expect(sanitizeName('x'.repeat(40))).toHaveLength(16)
    expect(sanitizeName('    ')).toBe('')
  })
  it('handles bad stored profiles', () => {
    expect(parseProfile({ displayName: 42 })).toEqual({ displayName: '' })
    expect(parseProfile(undefined)).toEqual({ displayName: '' })
  })
})

describe('parseRecords', () => {
  it('returns empty records for missing or corrupt data', () => {
    expect(parseRecords(undefined)).toEqual(emptyRecords())
    expect(parseRecords([1, 2])).toEqual(emptyRecords())
  })
  it('rejects negative, fractional and non-numeric values', () => {
    const r = parseRecords({ personalBest: 12.7, totalRuns: -3, totalChops: 'lots', totalPlaytimeMs: 5000 })
    expect(r).toEqual({ personalBest: 12, totalRuns: 0, totalChops: 0, totalPlaytimeMs: 5000, recentRuns: [] })
  })
})

describe('formatDuration', () => {
  it('formats seconds, minutes and hours', () => {
    expect(formatDuration(9_400)).toBe('9s')
    expect(formatDuration(252_000)).toBe('4m 12s')
    expect(formatDuration(3_900_000)).toBe('1h 05m')
  })
})
